# Spec 03: Staging Ledger

## Overview

The Staging Ledger is an intermediate holding area for imported bank transactions. No transaction enters the General Ledger directly from a bank import — it must first pass through staging and be approved by the user (or automatically approved if categorization confidence is high enough).

---

## Workflow

```
Bank CSV / Chrome Extension
        ↓
   importCsvUseCase
        ↓
  DescriptionNormalizer  ← strip bank noise from description
        ↓
  CategorizationPolicy   ← find matching keyword → account rule
        ↓
  Hash deduplication     ← skip if hash already in staging or GL
        ↓
  stagedTransactions/    ← write to Firestore
        ↓
  Status: "Needs Review" or "Ready" (if high-confidence match)
        ↓
  User reviews in Staging Ledger UI
        ↓
  ApproveTransactionUseCase  → creates JournalEntry in GL → deletes StagedTransaction
  RejectTransactionUseCase   → sets status: "Closed Account"
```

---

## StagedTransaction Fields

| Field | Type | Rules |
|---|---|---|
| `id` | string | Firestore auto-ID |
| `date` | string | `YYYY-MM-DD` |
| `description` | string | Raw bank description; stored verbatim |
| `normalizedDescription` | string | After `DescriptionNormalizer`; used for matching and display |
| `amountCents` | integer | Absolute positive amount |
| `sourceAccountId` | string | Bank account (funds come from here, e.g. Chequing - RBC) |
| `targetAccountId` | string | GL expense or income account; may be `9000` or `9010` |
| `status` | StagingStatus | See state machine |
| `hash` | string | SHA-256 dedup hash |
| `importSource` | string | `"csv"` or `"chrome-extension"` |
| `importedAt` | Timestamp | When this record was created |

---

## Status State Machine

See domain model spec (Spec 00) for the full transition table. Summary:

- `Needs Review` → assigned when no mapping rule matched or match confidence < threshold
- `AI Reviewed` → assigned by `geminiCategorizer` Cloud Function when Gemini is confident
- `Ready` → user has confirmed the `targetAccountId` and approved the transaction
- `Closed Account` → terminal state; transaction will not be posted

---

## Approval (Posting to GL)

`ApproveTransactionUseCase`:

1. Validate `stagedTransaction.status === "Ready"` (throws if not)
2. Resolve `sourceAccount` and `targetAccount` from Firestore
3. Determine posting direction:
   - If `sourceAccount.type === "ASSET"` and `targetAccount.type === "EXPENSE"`:
     - Debit: `targetAccount` (expense increases)
     - Credit: `sourceAccount` (asset decreases)
   - If `sourceAccount.type === "ASSET"` and `targetAccount.type === "INCOME"`:
     - Debit: `sourceAccount` (asset increases)
     - Credit: `targetAccount` (income increases)
   - If `sourceAccount.type === "LIABILITY"` and `targetAccount.type === "EXPENSE"`:
     - Debit: `targetAccount` (expense increases)
     - Credit: `sourceAccount` (liability increases)
   - *(Additional patterns: credit card payment, transfer between accounts — see domain model)*
4. Create `JournalEntry` with two legs
5. Compute hash; check for duplicate in GL (`findByHash`)
6. If duplicate: mark staging transaction as `Closed Account`; do not post
7. If not duplicate: write `JournalEntry` to Firestore GL; delete `StagedTransaction`

---

## Bulk Approval

`ApproveAllReadyUseCase`:
1. Query all staged transactions with `status === "Ready"` for the current user
2. Process each through `ApproveTransactionUseCase` in a Firestore batch write (max 500 per batch)
3. Return summary: `{ approved: N, skipped: M, errors: [] }`

---

## Description Normalizer

`DescriptionNormalizer.normalize(rawDescription: string): string`

Strips common bank noise patterns from raw bank descriptions. Rules applied in order:

1. Trim leading/trailing whitespace
2. Collapse multiple spaces to single space
3. Remove date patterns: `\b\d{2}[/-]\d{2}\b`, `\b\d{4}[/-]\d{2}[/-]\d{2}\b`
4. Remove reference/trace numbers: `#\d+`, `REF\d+`, `TRN\d+`
5. Remove POS terminal IDs: `POS\s*\d+`, `TERMINAL\s*\d+`
6. Remove card last-4: patterns like `CARD ENDING \d{4}`, `\*\*\*\*\d{4}`
7. Remove Canadian city codes: known 3-letter airport/city codes at string end (e.g., `YYZ`, `YVR`, `ON`, `BC`)
8. Normalize case: Title Case the result
9. Trim and collapse spaces again

Examples:
```
"TIM HORTONS #4921 POS 20240315 ON"     → "Tim Hortons"
"METRO GROCERY 0451 CARD ENDING 5750"   → "Metro Grocery"
"NETFLIX.COM REF9204820482"             → "Netflix.com"
"E-TRANSFER FROM J DOE REF#2948"        → "E-Transfer From J Doe"
```

The normalized description is stored in `normalizedDescription` and is what the mapping rules match against.

---

## Staging Ledger UI

### Table Columns

| Column | Notes |
|---|---|
| Date | YYYY-MM-DD; sortable |
| Raw Description | Truncated; hover to expand |
| Normalized Description | What the system matched against |
| Amount | Formatted currency (red for expenses, green for income) |
| From Account | Source bank account name |
| To Account | **Editable** — account selector dropdown; updates Firestore on change |
| Status | Color-coded badge |
| Actions | Approve, Reject, (Edit) |

### Row Editing

Clicking the "To Account" cell opens an inline searchable account selector. Changing the account:
1. Updates `targetAccountId` in Firestore
2. If the new account is not a sentinel (9000/9010), transitions status to `Ready`
3. If the account is a sentinel, status remains `Needs Review`

### Filters

- Status: Needs Review / AI Reviewed / Ready / Closed / All (default: active — excludes Closed)
- Date range
- Text search (matches normalized description)

### Bulk Actions

- Select rows with checkboxes
- "Approve Selected (Ready only)" — only processes rows with `status === "Ready"`; shows count
- "Reject Selected" — sets all selected to `Closed Account`

### Import Button

The "Import CSV" button opens a modal (see Spec 10 for CSV import details).

### "Approve All Ready" Button

Triggers `ApproveAllReadyUseCase`. Shows a confirmation dialog: "Post X transactions to the General Ledger?" with a summary list. Progress indicator during batch processing.
