# Spec 02: Journal Entries & General Ledger

## Overview

The General Ledger (GL) is the permanent, authoritative record of all financial transactions. Each transaction is recorded as a **journal entry** (JE) consisting of two or more balanced postings (legs).

---

## Journal Entry Lifecycle

```
Created (draft in form) → Validated (balanced) → Posted (written to Firestore GL)
                                                          ↓
                                               CLEARED (default status)
                                                          ↓
                                              RECONCILED (at month-end close)
                                                       ↓ ↓
                                              VOID (user action; not deleted)
```

A posted journal entry is **never deleted** from Firestore. It can only be **voided**, which sets `status: "void"`. A voided entry is displayed in the GL with a strikethrough style and does not affect account balances.

---

## Balancing Rule

Every journal entry must satisfy:

```
sum(postings where type === "DEBIT", amountCents) === sum(postings where type === "CREDIT", amountCents)
```

Tolerance: exact match (integer cents). No floating-point tolerance needed since all amounts are integers.

---

## Journal Entry ID Generation

IDs follow the format `JE-YYYYMM-NNN`:

1. Query Firestore for the highest existing `id` in the current month that matches the pattern `JE-YYYYMM-*`
2. Extract the sequence number and increment by 1
3. If no entry exists for the current month, start at `001`
4. Pad the sequence to 3 digits

This generation happens in the Firestore repository (`FirestoreLedgerRepository.getNextId()`). It is **not** done client-side to avoid race conditions — it uses a Firestore transaction.

---

## Deduplication Hash

Before posting, a SHA-256 hash is computed from:

```
"{date}|{normalizedDescription}|{amountCents}|{sourceAccountId}"
```

Where:
- `date` = ISO date string `YYYY-MM-DD`
- `normalizedDescription` = the result of running the raw description through `DescriptionNormalizer`
- `amountCents` = absolute amount of the transaction in cents
- `sourceAccountId` = the bank account's Firestore document ID

If a journal entry with the same hash already exists in `journalEntries`, the new entry is **silently skipped** (not an error). The hash is stored as the `hash` field on the journal entry.

---

## Zod Schema

```typescript
export const postingSchema = z.object({
  accountId: z.string().min(1),
  accountName: z.string().min(1),
  accountNumber: z.string().regex(/^\d{4}$/),
  type: z.enum(['DEBIT', 'CREDIT']),
  amountCents: z.number().int().positive(),
});

export const journalEntrySchema = z.object({
  id: z.string().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),   // YYYY-MM-DD
  description: z.string().min(1).max(500),
  hash: z.string().nullable().default(null),
  status: z.enum(['PENDING', 'CLEARED', 'RECONCILED', 'void']).default('CLEARED'),
  tags: z.array(z.string()).default([]),
  legs: z.array(postingSchema).min(2),
}).superRefine((data, ctx) => {
  const debits  = data.legs.filter(l => l.type === 'DEBIT').reduce((s, l) => s + l.amountCents, 0);
  const credits = data.legs.filter(l => l.type === 'CREDIT').reduce((s, l) => s + l.amountCents, 0);
  if (debits !== credits) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['legs'],
      message: `Entry is unbalanced: debits ${debits}¢ ≠ credits ${credits}¢`,
    });
  }
});
```

---

## Journal Entry Creation Form

### Fields

| Field | Component | Rules |
|---|---|---|
| Date | DatePicker (react-day-picker) | Required; defaults to today; cannot be in the future beyond +1 day |
| Description | Text input | Required; 1–500 chars |
| Tags | Multi-select combobox | Optional; free-text tags |
| Legs | Dynamic table (useFieldArray) | Min 2 legs; see below |

### Leg Fields

| Field | Component | Rules |
|---|---|---|
| Account | Searchable combobox | Required; only active accounts; search by name or number |
| Type | Toggle: Debit / Credit | Required |
| Amount | CurrencyInput | Required; must be > $0.00 |
| Remove | Button | Cannot remove if only 2 legs remain |

### Balance Indicator

A running totals bar shows:
- Total Debits: `$X.XX`
- Total Credits: `$X.XX`
- Difference: `$X.XX` (green when zero, red when non-zero)

The **Submit button is disabled** while the entry is unbalanced.

### Common Entry Templates (Shortcuts)

Pre-populate the form with common patterns:
- "Bank Expense" — debit Expense account + credit bank account
- "Bank Income" — debit bank account + credit income account
- "Credit Card Charge" — debit expense + credit credit card liability
- "Credit Card Payment" — debit credit card + credit bank account

---

## General Ledger View

### Table Columns (default visible)

| Column | Notes |
|---|---|
| Date | YYYY-MM-DD; sortable (default: newest first) |
| ID | `JE-YYYYMM-NNN`; click copies to clipboard |
| Description | Truncated to 60 chars; hover shows full |
| Account | Account name for this posting leg |
| Debit | Formatted in CAD; empty if this leg is a credit |
| Credit | Formatted in CAD; empty if this leg is a debit |
| Tags | Tag chips |
| Status | Badge: PENDING / CLEARED / RECONCILED / VOID |

### Expandable Row Detail

Clicking a row expands to show all legs of that journal entry in a nested table:
- Account Number, Account Name, Debit, Credit
- Total row: "Balanced ✓" or "⚠ Unbalanced" (data integrity warning)

### Filters

- **Date range**: from/to date pickers; defaults to current month
- **Account**: multi-select combobox; filters to entries containing any selected account
- **Status**: multi-select checkbox (CLEARED, RECONCILED, PENDING, VOID); defaults to all except VOID
- **Text search**: matches against description and tags (client-side, on loaded data)

### Actions

- "New Entry" button → `/gl/new`
- Row context menu: "Void Entry" → confirmation dialog → sets `status: "void"`
- "Export CSV" → downloads current view as CSV (all loaded rows, not just current page)

### Performance

- TanStack Virtual (`@tanstack/react-virtual`) used for rows when result count > 200
- Initial load: 90 days of data; "Load more" button extends in 90-day increments
- `onSnapshot` listener scoped to the current date filter to avoid loading the entire GL history
