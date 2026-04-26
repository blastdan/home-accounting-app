# Architecture

## System Diagram

```
┌─────────────────────────────────────────────────────────────┐
│  Browser (SPA)                                              │
│                                                             │
│  Vite + React + React Router v7 (SPA Mode)                  │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌───────────┐  │
│  │  routes/ │  │ domain/  │  │  infra/  │  │components/│  │
│  │  (pages) │→ │ (models) │→ │firestore │  │(ui+feats) │  │
│  └──────────┘  └──────────┘  └──────────┘  └───────────┘  │
│       ↕ Firestore SDK (real-time onSnapshot + offline)      │
└─────────────────────────────────────────────────────────────┘
                        ↕
┌─────────────────────────────────────────────────────────────┐
│  Firebase Platform                                          │
│                                                             │
│  ┌─────────────┐  ┌──────────────┐  ┌────────────────────┐ │
│  │  Firestore  │  │ Firebase Auth│  │  Firebase Hosting  │ │
│  │ (documents) │  │ (Google OAuth│  │  (static CDN SPA)  │ │
│  └─────────────┘  └──────────────┘  └────────────────────┘ │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  Cloud Functions (TypeScript)                        │   │
│  │  ├── billNotifier     (Cloud Scheduler: daily/weekly)│   │
│  │  ├── geminiCategorizer (Cloud Scheduler: nightly)    │   │
│  │  ├── reportComputer   (Firestore trigger + Scheduler)│   │
│  │  └── calendarSync     (Firestore trigger)            │   │
│  └──────────────────────────────────────────────────────┘   │
│  ┌────────────────────┐  ┌──────────────────────────────┐   │
│  │  "Trigger Email"   │  │  Firebase Cloud Messaging    │   │
│  │  Extension (SMTP   │  │  (FCM push notifications)    │   │
│  │  via Mailgun)      │  └──────────────────────────────┘   │
│  └────────────────────┘                                     │
└─────────────────────────────────────────────────────────────┘
                        ↕
┌─────────────────────────────────────────────────────────────┐
│  External Services                                          │
│  ├── Mailgun SMTP (email delivery)                          │
│  ├── Google Calendar API (bill due dates → calendar events) │
│  ├── Google Tasks API (bill due dates → tasks)              │
│  └── Gemini REST API (transaction categorization)           │
└─────────────────────────────────────────────────────────────┘
```

## Tech Stack

| Layer | Technology | Version | Notes |
|---|---|---|---|
| Build tool | Vite | ^6 | Fast dev server, optimized prod builds |
| Framework | React | ^19 | Concurrent rendering |
| Routing | React Router | v7 (SPA Mode) | `ssr: false`; file-based routing; no server runtime |
| Language | TypeScript | ^5.5 | Strict mode enabled |
| Styling | Tailwind CSS | ^4 | Utility-first; shadcn/ui prerequisite |
| UI primitives | shadcn/ui | latest | Components copied into repo; you own the source |
| Data tables | @tanstack/react-table | ^8 | Headless; grouping + aggregation for reports |
| Virtualisation | @tanstack/react-virtual | ^3 | Virtual rows for large GL tables |
| Client state | @tanstack/react-query | ^5 | Cache + optimistic updates for Firestore mutations |
| Forms | react-hook-form | ^7 | Uncontrolled; `useFieldArray` for multi-leg entries |
| Validation | zod | ^4 | Schema-level balance rule enforcement |
| Money math | dinero.js | ^2 | Integer-safe cents; no float drift |
| Date math | date-fns + date-fns-tz | ^4 | Tree-shakeable; period/interval helpers |
| CSV parsing | papaparse | ^5 | Client-side; per-row Zod validation |
| Charts | recharts | ^2 | React-native; dashboard visualisations |
| Database | Firebase Firestore | ^11 | Native Mode; real-time listeners; offline persistence |
| Auth | Firebase Auth | ^11 | Google OAuth provider |
| Hosting | Firebase Hosting | — | Static CDN; `firebase deploy` |
| Functions | Firebase Functions | ^6 | TypeScript; Cloud Scheduler triggers |
| Email | Firebase "Trigger Email" extension | — | Firestore write → Mailgun SMTP |
| Push | Firebase Cloud Messaging | ^11 | Web push notifications |
| Testing | Vitest | ^2 | Unit tests; domain layer only |
| CI/CD | GitHub Actions | — | `firebase deploy` on push to `main` |

## Source Layout

```
home-accounting-app/
├── src/
│   ├── routes/                    # React Router v7 file-based routes
│   │   ├── _layout.tsx            # Root layout: auth guard + nav shell
│   │   ├── index.tsx              # Dashboard redirect
│   │   ├── login.tsx              # Google sign-in page
│   │   ├── gl.tsx                 # General Ledger
│   │   ├── gl.new.tsx             # New journal entry form
│   │   ├── staging.tsx            # Staged transactions
│   │   ├── accounts.tsx           # Chart of Accounts
│   │   ├── accounts.new.tsx       # New account form
│   │   ├── bills.tsx              # Bill Planner list
│   │   ├── bills.$id.tsx          # Bill detail + occurrences
│   │   ├── bills.new.tsx          # New bill schedule form
│   │   ├── reconcile.tsx          # Bank reconciliation
│   │   ├── reports.tsx            # Reports index
│   │   └── reports.$type.tsx      # Rendered report (balance-sheet | income-statement | trial-balance)
│   │
│   ├── domain/                    # Pure TypeScript domain layer — zero Firebase imports
│   │   ├── models/
│   │   │   ├── Account.ts
│   │   │   ├── JournalEntry.ts
│   │   │   ├── Posting.ts
│   │   │   ├── StagedTransaction.ts
│   │   │   ├── BillSchedule.ts
│   │   │   ├── BillOccurrence.ts
│   │   │   ├── CategorizationRule.ts
│   │   │   ├── BalanceSnapshot.ts
│   │   │   └── enums.ts           # AccountType, PostingType, StagingStatus, BillFrequency, BillStatus…
│   │   ├── services/
│   │   │   ├── BalanceCalculator.ts
│   │   │   ├── CategorizationPolicy.ts
│   │   │   ├── DescriptionNormalizer.ts
│   │   │   └── StagingStatusMachine.ts
│   │   ├── repositories/          # Interfaces only — no Firebase imports
│   │   │   ├── ILedgerRepository.ts
│   │   │   ├── IAccountRepository.ts
│   │   │   ├── IStagingRepository.ts
│   │   │   ├── IBillRepository.ts
│   │   │   └── IBalanceSnapshotRepository.ts
│   │   └── validation/
│   │       ├── Guard.ts
│   │       ├── ValidationResult.ts
│   │       └── schemas/           # Zod schemas matching domain models
│   │
│   ├── infrastructure/
│   │   └── firestore/             # Firestore implementations of domain repository interfaces
│   │       ├── FirestoreLedgerRepository.ts
│   │       ├── FirestoreAccountRepository.ts
│   │       ├── FirestoreStagingRepository.ts
│   │       ├── FirestoreBillRepository.ts
│   │       ├── FirestoreBalanceSnapshotRepository.ts
│   │       ├── FirestoreReportRepository.ts
│   │       ├── FirestoreMappingRepository.ts
│   │       └── converters/        # Firestore ↔ domain model converters
│   │
│   ├── application/               # Use-case orchestration; depends on domain + infra interfaces
│   │   ├── PostTransactionUseCase.ts
│   │   ├── ImportCsvUseCase.ts
│   │   ├── ApproveTransactionUseCase.ts
│   │   ├── ComputeBalancesUseCase.ts
│   │   ├── RunMonthEndCloseUseCase.ts
│   │   └── GenerateReportUseCase.ts
│   │
│   ├── components/
│   │   ├── ui/                    # shadcn/ui primitives (auto-generated; do not edit manually)
│   │   └── features/              # Feature-specific composite components
│   │       ├── gl/
│   │       ├── staging/
│   │       ├── bills/
│   │       ├── reports/
│   │       └── dashboard/
│   │
│   ├── hooks/                     # Custom React hooks
│   │   ├── useFirestore.ts        # Generic onSnapshot wrapper with TanStack Query
│   │   ├── useAuth.ts             # Firebase Auth state
│   │   └── useCurrencyInput.ts    # Controlled currency input formatting
│   │
│   ├── lib/
│   │   ├── firebase.ts            # Firebase app + SDK initialization
│   │   ├── money.ts               # dinero.js helpers and formatters
│   │   └── csv/                   # Papaparse adapters per bank format
│   │
│   └── main.tsx                   # React app entry point
│
├── functions/                     # Cloud Functions (TypeScript, separate tsconfig)
│   ├── src/
│   │   ├── billNotifier.ts
│   │   ├── geminiCategorizer.ts
│   │   ├── reportComputer.ts
│   │   └── calendarSync.ts
│   ├── package.json
│   └── tsconfig.json
│
├── docs/
│   ├── specs/                     # Feature specifications (source of truth for domain rules)
│   ├── adr/                       # Architecture Decision Records
│   ├── ARCHITECTURE.md            # This file
│   └── PRINCIPLES.md
│
├── firestore.rules                # Firestore Security Rules
├── firestore.indexes.json         # Composite index declarations
├── firebase.json                  # Firebase project configuration
├── .firebaserc                    # Firebase project aliases
├── vite.config.ts
├── tailwind.config.ts
├── tsconfig.json
├── package.json
└── vitest.config.ts
```

## Firestore Data Model

All user data lives under `/users/{userId}/` providing per-user isolation enforced by Security Rules.

### Collection: `accounts`

```
/users/{userId}/accounts/{accountId}
{
  id: string,                    // e.g. "acc_1110"
  name: string,                  // e.g. "Chequing - RBC"
  number: string,                // e.g. "1110"
  group: string,                 // e.g. "Cash & Equivalents"
  type: AccountType,             // "ASSET" | "LIABILITY" | "EQUITY" | "INCOME" | "EXPENSE"
  isActive: boolean,
  shortNumber: string | null,    // last-4 digits of bank account (for matching)
  description: string,
  createdAt: Timestamp,
  updatedAt: Timestamp
}
```

### Collection: `journalEntries`

```
/users/{userId}/journalEntries/{entryId}
{
  id: string,                    // e.g. "JE-202604-001"
  date: Timestamp,
  description: string,
  hash: string,                  // SHA-256 deduplication hash
  status: ReconciliationStatus,  // "PENDING" | "CLEARED" | "RECONCILED"
  tags: string[],
  legs: [                        // embedded array — no sub-collection
    {
      accountId: string,
      accountName: string,
      accountNumber: string,
      type: PostingType,         // "DEBIT" | "CREDIT"
      amountCents: number        // integer; amount × 100
    }
  ],
  createdAt: Timestamp,
  updatedAt: Timestamp
}
```

**Invariant:** `sum(legs where type=DEBIT amountCents) === sum(legs where type=CREDIT amountCents)`

### Collection: `stagedTransactions`

```
/users/{userId}/stagedTransactions/{txId}
{
  id: string,
  date: Timestamp,
  description: string,           // raw bank description
  normalizedDescription: string, // after DescriptionNormalizer
  amountCents: number,
  sourceAccountId: string,       // bank account (funds come from here)
  targetAccountId: string,       // GL expense/income account
  status: StagingStatus,         // "Ready" | "Needs Review" | "AI Reviewed" | "Closed Account"
  hash: string,
  importSource: string,          // "csv" | "chrome-extension"
  importedAt: Timestamp,
  createdAt: Timestamp,
  updatedAt: Timestamp
}
```

### Collection: `billSchedules`

```
/users/{userId}/billSchedules/{scheduleId}
{
  id: string,                    // e.g. "BS-001"
  name: string,
  category: string,              // GL account name
  frequency: BillFrequency,
  startDate: Timestamp,
  endDate: Timestamp | null,
  isVariable: boolean,
  fixedAmountCents: number | null,
  typicalAmountCents: number | null,
  paymentAccount: string,
  dueDayOfMonth: number | null,  // 1–28
  isActive: boolean,
  warningDays: number,           // days before due = "Due Soon" (default 7)
  billerAccountNumber: string | null,
  notes: string,
  createdAt: Timestamp,
  updatedAt: Timestamp
}
```

### Collection: `billOccurrences`

```
/users/{userId}/billOccurrences/{occurrenceId}
{
  id: string,
  scheduleId: string,
  dueDate: Timestamp,
  amountCents: number | null,    // null for estimated variable bills
  status: BillStatus,            // "Upcoming" | "Due Soon" | "Overdue" | "Paid" | "Skipped" | "Estimated"
  linkedEntryId: string | null,  // FK to journalEntries/{id}
  paidDate: Timestamp | null,
  notes: string,
  createdAt: Timestamp,
  updatedAt: Timestamp
}
```

### Collection: `mappings`

```
/users/{userId}/mappings/{mappingId}
{
  id: string,
  keyword: string,               // substring match against normalizedDescription
  targetAccountId: string,
  direction: "debit" | "credit" | "any",
  payeeGroup: string | null,
  priority: number,              // higher = checked first
  isActive: boolean,
  createdAt: Timestamp,
  updatedAt: Timestamp
}
```

### Collection: `balanceSnapshots`

```
/users/{userId}/balanceSnapshots/{snapshotId}
{
  accountId: string,
  periodEnd: string,             // "YYYY-MM-DD" — last day of computed period
  balanceCents: number,
  computedAt: Timestamp
}
```

### Collection: `reports`

```
/users/{userId}/reports/{reportId}
{
  id: string,                    // e.g. "trial-balance-2026-04"
  type: ReportType,              // "trial_balance" | "balance_sheet" | "income_statement"
  period: string,                // "YYYY-MM" or "YYYY" for annual
  status: "computing" | "ready" | "error",
  generatedAt: Timestamp | null,
  data: object,                  // report-specific payload (see reports spec)
  errorMessage: string | null
}
```

### Collection: `reportRequests`

```
/users/{userId}/reportRequests/{requestId}
{
  type: ReportType,
  period: string,
  requestedAt: Timestamp
}
```
A Cloud Function listens for new documents here and triggers report recomputation.

### Collection: `reconciliationLogs`

```
/users/{userId}/reconciliationLogs/{logId}
{
  id: string,
  runAt: Timestamp,
  accountId: string,
  bankBalanceCents: number,
  glBalanceCents: number,
  differenceCents: number,
  status: "MATCHED" | "DISCREPANCY",
  unreconciledEntryIds: string[]
}
```

### Top-level: `mail`

```
/mail/{docId}
{
  to: string | string[],
  message: {
    subject: string,
    html: string,
    text?: string
  }
}
```
Watched by the Firebase "Trigger Email from Firestore" extension. Documents are auto-deleted via TTL after delivery.

## Firestore Security Rules Summary

```
// All user data is scoped to the authenticated user
match /users/{userId}/{document=**} {
  allow read, write: if request.auth != null && request.auth.uid == userId;
}

// mail collection: written only by Cloud Functions (Admin SDK bypasses rules)
match /mail/{docId} {
  allow read, write: if false; // Cloud Functions use Admin SDK
}
```

## Key Architectural Patterns

### 1. Layered Architecture (Clean Architecture lite)

```
routes → application → domain ← infrastructure
```

- **domain**: Pure TypeScript. No Firebase, no React. Models, interfaces, value objects, domain services. 100% unit-testable with Vitest.
- **infrastructure**: Firestore implementations of domain repository interfaces. Handles Firestore converters, batch writes, index-aware query construction.
- **application**: Use-case orchestration. Calls domain services through repository interfaces. No UI concerns.
- **routes**: React Router route components. Call application use-cases and bind results to UI.

### 2. Money as Cents (Integer)

All monetary amounts are stored as **cents (integer)** throughout:
- Firestore fields: `amountCents: number` (integer)
- Domain objects: use `dinero.js` Dinero objects internally
- Display: `formatCents(amountCents)` → `"$1,234.56"`
- Never use floating-point arithmetic on money values.

### 3. Real-Time Data with onSnapshot

GL, staging, and dashboard data use Firestore `onSnapshot` listeners for real-time updates. These live in custom React hooks (`useFirestore.ts`) that integrate with TanStack Query's `setQueryData` for optimistic UI.

### 4. Reports as Cached Firestore Documents

Expensive report computations (trial balance, income statement) are precomputed by Cloud Functions and stored in the `reports/` collection. The UI reads `reports/{id}` via `onSnapshot` — the `status` field transitions `computing → ready`, driving the loading indicator. On-demand recompute is triggered by writing to `reportRequests/`.

### 5. No API Routes

There is no server in this application. All data operations go directly from the browser to Firestore via the Firebase client SDK. Cloud Functions are triggered by:
- Firestore document creation (e.g., new `reportRequests/` doc)
- Cloud Scheduler (scheduled jobs: bill notifier, Gemini categorizer)
- HTTP callable functions (none currently planned)

Security is enforced by Firestore Security Rules and Firebase Auth.

## Deployment

```
GitHub (main branch)
    ↓ GitHub Actions
Firebase Hosting (static SPA assets)
Firebase Functions (Cloud Functions)
Firebase Extensions (Trigger Email)
```

All configuration (API keys, service account credentials) are stored in Firebase Secret Manager and injected as environment variables into Cloud Functions at runtime.
