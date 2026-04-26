# Epics & Features

This document describes all work for the Home Accounting App, organized by Epic. Each Epic corresponds to a build phase. Features within each Epic are ordered by priority and dependency.

---

## Epic 1: Foundation

**Goal:** A deployable, authenticated shell with the data layer wired to Firebase. No accounting features yet — just the project skeleton, auth flow, and infrastructure working end-to-end.

### Features

#### F1.1 — Project Bootstrap
- Initialize Vite + React 19 + TypeScript 5 project
- Configure React Router v7 in SPA Mode with file-based routing
- Configure Tailwind CSS v4
- Install and configure shadcn/ui CLI
- Configure Vitest with `@vitest/coverage-v8`
- Set up ESLint + Prettier
- Configure path aliases (`@/` → `src/`)

#### F1.2 — Firebase Project Setup
- Create Firebase project in GCP Console
- Enable Firestore (Native Mode)
- Enable Firebase Authentication (Google provider)
- Enable Firebase Hosting
- Configure Firebase Emulator Suite for local development (Auth, Firestore)
- Add `firebase.json`, `.firebaserc`, `firestore.rules`, `firestore.indexes.json`

#### F1.3 — Authentication
- Google OAuth sign-in page (`routes/login.tsx`)
- Auth state provider using `onAuthStateChanged`
- `useAuth` hook exposing `{ user, loading, signIn, signOut }`
- Route-level auth guard in `routes/_layout.tsx` — unauthenticated users redirected to `/login`
- Sign-out button in navigation shell

#### F1.4 — Application Shell
- Responsive navigation sidebar with links to all major sections
- Dashboard placeholder route (`routes/index.tsx`)
- Breadcrumb / page title component

#### F1.5 — Core Domain Types
- Port all domain enums from GAS: `AccountType`, `PostingType`, `ReconciliationStatus`, `StagingStatus`, `BillFrequency`, `BillStatus`
- Implement `Guard.ts` with all assertion methods
- Implement `ValidationResult.ts` and `Validator.ts`
- Implement `Money.ts` wrappers around `dinero.js` v2

#### F1.6 — Money Utilities
- `src/lib/money.ts`: `formatCents()`, `parseCentsFromString()`, `centsToCAD()`, Dinero helpers
- `CurrencyInput` component (`src/components/ui/currency-input.tsx`) — formatted, uncontrolled, stores cents internally
- Unit tests for all money utilities

#### F1.7 — CI/CD Pipeline
- GitHub Actions workflow: lint → test → build → `firebase deploy` on push to `main`
- Firebase service account key stored as GitHub Actions secret
- Deploy preview on PRs (Firebase Hosting preview channels)

---

## Epic 2: Chart of Accounts & General Ledger

**Goal:** Users can manage the Chart of Accounts and create/view journal entries. The GL is the core of the application.

### Features

#### F2.1 — Chart of Accounts Data Layer
- `Account` TypeScript domain model
- `accountSchema` Zod schema
- `IAccountRepository` interface
- `FirestoreAccountRepository` implementation
- Seed data: import 95 accounts from `account-seed.csv` via a one-time seed Cloud Function or admin script

#### F2.2 — Chart of Accounts UI
- Account list table (`routes/accounts.tsx`) with shadcn Table + TanStack Table
  - Columns: Number, Name, Group, Type, Active status
  - Sorting, filtering by type and group
  - Column visibility toggle
- New account form (`routes/accounts.new.tsx`)
  - Fields: Name, Number, Group, Type, Short Number, Description, Active
  - Zod validation; Guard enforces account number uniqueness
- Edit account inline or via modal
- Deactivate account (soft delete — `isActive: false`)
- System accounts (9000, 9010) are read-only — cannot be modified or deleted

#### F2.3 — Journal Entry Domain
- `JournalEntry` TypeScript domain model with `addDebit()` / `addCredit()` fluent API
- `Posting` type
- `journalEntrySchema` Zod schema with `superRefine` balance validation
- `PostingValidator` domain service
- `ILedgerRepository` interface with: `save()`, `findById()`, `findByDateRange()`, `findByHash()`, `loadAllHashes()`, `getNextId()`
- Unit tests for: balance invariant, deduplication hash, status lifecycle

#### F2.4 — General Ledger Data Layer
- `FirestoreLedgerRepository` implementation
- Sequential ID generation: `JE-YYYYMM-NNN` format, padded to 3 digits, per-month counter
- SHA-256 deduplication hash computation: `hash(date + description + amount + sourceAccount)`
- Batch write support for multi-entry imports

#### F2.5 — Journal Entry Creation UI
- New journal entry form (`routes/gl.new.tsx`)
  - Date picker (`react-day-picker`)
  - Description text input
  - Tags multi-select
  - Dynamic legs table using `useFieldArray` (react-hook-form)
    - Per-leg: Account selector (searchable combobox), Type (Debit/Credit), Amount (CurrencyInput)
    - Add/remove leg buttons
  - Running balance indicator: shows current debit/credit totals; highlights when balanced
  - Submit disabled while entry is unbalanced
  - Zod `superRefine` validates balance at schema level
- Success redirect to GL with new entry highlighted

#### F2.6 — General Ledger View
- GL table (`routes/gl.tsx`) using TanStack Table + TanStack Virtual
  - Columns: Date, ID, Description, Account, Debit, Credit, Balance (running), Tags, Status
  - Real-time `onSnapshot` via `useFirestore` hook
  - Column sorting (Date default: newest first)
  - Date range filter (from/to date pickers)
  - Account filter (multi-select)
  - Global text search (description + tags)
  - Column visibility toggle
  - Pagination (50 rows default) or virtual scroll for large datasets
- Click a row to expand and see all legs of the journal entry
- Void entry action (sets `status: "void"`; does not delete)

#### F2.7 — Balance Computation
- `BalanceCalculator` domain service: given a list of `JournalEntry` objects and an account, compute the running balance respecting normal balance direction
- `IBalanceSnapshotRepository` interface and `FirestoreBalanceSnapshotRepository`
- `ComputeBalancesUseCase`: computes balances for all accounts for a given period; writes snapshots to Firestore
- Account balance displayed on Chart of Accounts list

---

## Epic 3: Transaction Import Pipeline

**Goal:** Users can import bank transactions from CSV files. Imported transactions land in a Staging Ledger for review and categorization before being posted to the GL.

### Features

#### F3.1 — CSV Import Framework
- `src/lib/csv/` directory with abstract `BankCsvAdapter` interface
- `CsvAdapterRegistry` mapping bank name → adapter
- `RbcCsvAdapter` — parses RBC export format (date, description, debit/credit/balance columns)
- `importCsvUseCase`: parse file → validate each row with Zod schema → deduplicate by hash → create `StagedTransaction` objects
- Import errors collected and returned; valid rows imported even if some fail
- Unit tests for RBC adapter with sample CSV fixture data

#### F3.2 — CSV Import UI
- Import modal/drawer accessible from Staging Ledger route
  - Bank selector dropdown (RBC; extensible)
  - File drop zone (drag-and-drop + click to browse)
  - Preview: shows first 5 rows before import
  - Import button triggers `importCsvUseCase`
  - Result summary: "X imported, Y duplicates skipped, Z errors"
- Error detail expandable section listing each row error with the row data

#### F3.3 — Staging Ledger Data Layer
- `StagedTransaction` TypeScript domain model
- `StagingStatusMachine` domain service (port from GAS)
- `stagedTransactionSchema` Zod schema
- `IStagingRepository` interface
- `FirestoreStagingRepository` implementation

#### F3.4 — Description Normalization & Categorization
- `DescriptionNormalizer` domain service: strips bank noise (POS codes, terminal IDs, date stamps, reference numbers) from raw bank descriptions
- `CategorizationRule` and `CategorizationPolicy` domain services: given a normalized description and a list of mapping rules, return the best matching account
- `IMappingRepository` interface and `FirestoreMappingRepository`
- On import: each staged transaction is run through normalizer + categorization policy; matching account set as `targetAccountId`; unmatched transactions get `EXPENSE_UNCATEGORIZED` or `INCOME_UNCATEGORIZED`

#### F3.5 — Staging Ledger UI
- Staging table (`routes/staging.tsx`) using TanStack Table
  - Columns: Date, Description (raw + normalized), Amount, From Account, To Account (editable), Status, Actions
  - Real-time `onSnapshot`
  - Filter by status
  - Inline account selector for `targetAccountId` — updates Firestore on change
  - Status badge (color-coded by `StagingStatus`)
- Bulk actions: "Approve selected", "Reject selected"
- Single-row actions: Approve → posts to GL; Reject → `CLOSED_ACCOUNT`; Edit account
- "Approve All Ready" button — posts all `READY` staged transactions to GL in a batch

#### F3.6 — Mappings Editor
- Mappings table (`routes/accounts.tsx` sub-tab or `/mappings`) listing all keyword rules
  - Columns: Keyword, Target Account, Direction, Priority, Active
- Add/edit/delete mapping rules
- "Test a description" input that runs the normalizer + categorization policy live and shows which rule matched

---

## Epic 4: Bill Planner, Notifications & Integrations

**Goal:** Recurring bills are tracked with full lifecycle management. Email and push notifications keep the household informed. Google Calendar and Tasks are synced automatically.

### Features

#### F4.1 — Bill Planner Data Layer
- `BillSchedule` and `BillOccurrence` TypeScript domain models (port from GAS)
- `BillFrequency` and `BillStatus` enums
- `billScheduleSchema` and `billOccurrenceSchema` Zod schemas
- `IBillRepository` interface and `FirestoreBillRepository`
- `generateOccurrences(schedule, fromDate, toDate)` domain service: generates due-date instances from a schedule

#### F4.2 — Bill Schedule CRUD
- Bill list (`routes/bills.tsx`)
  - Grouped by frequency
  - Shows: Name, Amount, Next Due Date, Status, Payment Account
  - Active / Archived toggle
- New bill form (`routes/bills.new.tsx`)
  - Fields: Name, Category (account selector), Frequency, Start Date, Fixed/Variable toggle, Amount, Due Day, Payment Account, Warning Days, Notes
- Edit bill via detail page (`routes/bills.$id.tsx`)
- Archive bill (soft delete; sets `isActive: false`)

#### F4.3 — Bill Occurrences
- Bill detail page (`routes/bills.$id.tsx`) shows the occurrence timeline for the bill
  - Upcoming occurrences generated 3 months ahead
  - Past occurrences with status
- Mark occurrence as Paid: triggers `ApproveOccurrenceUseCase` which creates a GL journal entry and links back to the occurrence (`linkedEntryId`)
- Mark as Skipped
- Variable bill: enter the actual amount when marking as paid

#### F4.4 — Notifications Cloud Functions
- `functions/src/billNotifier.ts`
  - Triggered by Cloud Scheduler: daily at 08:00 local time
  - Queries `billOccurrences` for items transitioning to `DUE_SOON` or `OVERDUE`
  - Writes to `/mail/` collection → "Trigger Email" extension sends via Mailgun
  - Sends FCM push notification to registered device tokens
- `functions/src/billNotifier.ts` (weekly digest)
  - Triggered by Cloud Scheduler: every Monday at 08:00
  - Summarizes upcoming bills for the next 14 days and any overdue items
  - Email uses a Handlebars template stored in `emailTemplates/weeklyDigest`

#### F4.5 — Google Calendar Integration
- `functions/src/calendarSync.ts`
  - Triggered by Firestore `onWrite` on `billOccurrences`
  - Uses `googleapis` npm package with a GCP service account
  - Creates/updates a Google Calendar event for each bill occurrence's due date
  - Event title: `"[Bill Due] {BillSchedule.name} — ${amount}"`
  - Event description includes payment account and notes
  - Deletes calendar event when occurrence is marked Paid or Skipped

#### F4.6 — Google Tasks Integration
- Same `calendarSync.ts` function also creates a Google Task for each upcoming occurrence
- Task title: `"Pay {BillSchedule.name} by {dueDate}"`
- Task is marked complete when occurrence is marked Paid

#### F4.7 — Chrome Extension Endpoint Update
- Update Chrome extension `background.js` API endpoint URL to point to a new Firebase HTTP callable Cloud Function (or Firestore REST API write)
- Replace GAS session auth with Firebase Auth ID token in `Authorization: Bearer {idToken}` header
- Add Firebase Hosting domain to extension `host_permissions` in `manifest.json`
- Scraping logic (`content.js`, `selectors.js`) is unchanged

---

## Epic 5: Reports, Dashboard & AI

**Goal:** Full financial reporting suite (Balance Sheet, Income Statement, Trial Balance), an interactive dashboard, AI-assisted categorization, bank reconciliation, and month-end close.

### Features

#### F5.1 — Report Computation Cloud Function
- `functions/src/reportComputer.ts`
  - Triggered by: new `reportRequests/{id}` document (on-demand) and Cloud Scheduler (nightly for current period)
  - Sets `reports/{id}.status = "computing"` immediately
  - Queries all `journalEntries` for the requested period
  - Computes the report in-memory using `BalanceCalculator`
  - Writes completed report data to `reports/{id}` with `status = "ready"`
  - On error: sets `status = "error"` with `errorMessage`

#### F5.2 — Trial Balance
- `routes/reports.$type.tsx` (type = `"trial-balance"`)
- Reads `reports/trial-balance-{period}` via `onSnapshot`
- TanStack Table: columns Account Number, Account Name, Debit Total, Credit Total, Balance
- Subtotals per account group (using TanStack Table row grouping)
- Grand total row asserting debits = credits
- Period selector (month/year)
- "Refresh" button writes to `reportRequests/`
- Export to CSV button

#### F5.3 — Income Statement
- `routes/reports.$type.tsx` (type = `"income-statement"`)
- Reads `reports/income-statement-{period}`
- Income section: all INCOME accounts with period totals
- Expense section: all EXPENSE accounts with period totals, grouped by category
- Net Income row
- Comparison to previous period (delta column)
- Period selector + refresh + CSV export

#### F5.4 — Balance Sheet
- `routes/reports.$type.tsx` (type = `"balance-sheet"`)
- Reads `reports/balance-sheet-{period}`
- Assets section, Liabilities section, Equity section
- Assets = Liabilities + Equity validation row
- Period selector + refresh + CSV export

#### F5.5 — Dashboard
- `routes/index.tsx` (dashboard landing)
- Key metrics cards (real-time via `onSnapshot` on balance snapshots):
  - Current month net income
  - Total cash (sum of ASSET Cash & Equivalents accounts)
  - Total liabilities (sum of LIABILITY accounts)
  - Net worth (Assets − Liabilities)
- Spending by category bar chart (recharts) — current month EXPENSE accounts
- Upcoming bills widget (next 14 days from `billOccurrences`)
- Recently posted transactions (last 10 from `journalEntries`)
- Overdue bills alert banner

#### F5.6 — Gemini Auto-Categorization
- `functions/src/geminiCategorizer.ts`
  - Triggered by Cloud Scheduler: nightly at 02:00
  - Queries `stagedTransactions` with `status = "Needs Review"`
  - Batches up to 50 transactions per Gemini call
  - Sends structured prompt with existing mappings and transaction descriptions
  - Parses Gemini JSON response: `[{ hash, suggestedAccount, confidence, suggestedKeyword }]`
  - High confidence (>0.85): sets `status = "AI Reviewed"` and updates `targetAccountId`
  - Low confidence: leaves `status = "Needs Review"` for human review
  - Creates new mapping rule suggestions for human approval (stored in a `mappingSuggestions` sub-collection)

#### F5.7 — Bank Reconciliation
- `routes/reconcile.tsx`
  - Account selector (bank accounts only)
  - Enter bank statement ending balance (CurrencyInput)
  - Displays unreconciled GL entries for the account
  - Checkboxes to mark entries as cleared
  - Running cleared balance vs. bank statement balance
  - "Complete Reconciliation" button when `clearedBalance === bankBalance`
  - Writes `reconciliationLog` document on completion
- Reconciliation log viewer (expandable section with past reconciliations)

#### F5.8 — Month-End Close
- `routes/reports.tsx` close button (or dedicated route)
- `RunMonthEndCloseUseCase`:
  1. Validate all staged transactions are resolved (no `NEEDS_REVIEW` remaining)
  2. Compute and store Balance Sheet, Income Statement, Trial Balance for the closing period
  3. Mark all `CLEARED` GL entries as `RECONCILED`
  4. Generate Retained Earnings roll-forward journal entry
  5. Write closing summary email to `/mail/` collection
- Close is reversible only for the current period; prior periods are locked (UI shows lock icon)

---

## Cross-Cutting Features

### CF-1 — Error Handling
- React Error Boundaries on all route components
- Toast notifications (shadcn Sonner) for success/error feedback on mutations
- Cloud Function error logging to Google Cloud Logging

### CF-2 — Offline Support
- Firestore `enableIndexedDbPersistence()` initialized on app start
- Offline indicator banner when Firebase detects no connectivity
- Mutations queued offline and synced on reconnect

### CF-3 — Accessibility
- All shadcn/Radix components are ARIA-compliant by default
- Keyboard navigation for all tables and forms
- Focus management on modal open/close

### CF-4 — Data Export
- CSV export on all report tables
- JSON export of the full Chart of Accounts (for backup/migration)
