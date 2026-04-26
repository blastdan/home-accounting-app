# Spec 06: Bank Reconciliation

## Overview

Bank reconciliation is the process of verifying that the GL balance for a bank account matches the actual bank statement balance at a point in time. Discrepancies are surfaced so the user can investigate missing or incorrect transactions.

---

## Reconciliation Process

1. User selects a bank account (ASSET type with a `shortNumber`)
2. User enters the **bank statement ending balance** (from the bank's website or statement)
3. The system loads all **unreconciled GL entries** for that account (status: `PENDING` or `CLEARED`)
4. User checks off entries that appear on the bank statement ("clearing" them)
5. The system computes: `clearedBalance = startingBalance + sum(cleared debits) - sum(cleared credits)`
6. When `clearedBalance === bankStatementBalance`, reconciliation is complete
7. User clicks "Complete Reconciliation" — all cleared entries are marked `RECONCILED`; a `reconciliationLog` record is written

---

## Reconciliation Log Fields

| Field | Type | Description |
|---|---|---|
| `id` | string | Firestore auto-ID |
| `runAt` | Timestamp | When reconciliation was completed |
| `accountId` | string | The bank account reconciled |
| `bankBalanceCents` | integer | Entered bank statement balance |
| `glBalanceCents` | integer | Computed GL balance at time of reconciliation |
| `differenceCents` | integer | `bankBalanceCents - glBalanceCents`; 0 when matched |
| `status` | `"MATCHED"` \| `"DISCREPANCY"` | |
| `unreconciledEntryIds` | string[] | IDs of entries left uncleared at completion (for DISCREPANCY) |

---

## Balance Computation During Reconciliation

**Starting balance:** The balance as of the most recent `RECONCILED` entry for this account (from the last completed reconciliation). If no prior reconciliation exists, the Opening Balance journal entry for the account is used.

**Running cleared balance:**
```
clearedBalance = startingBalance
for each entry marked "cleared" in the UI:
  if posting.type === "DEBIT" and account.normalBalance === "DEBIT":
    clearedBalance += posting.amountCents
  else:
    clearedBalance -= posting.amountCents
```

---

## Reconciliation UI (`/reconcile`)

### Step 1: Setup

- Account selector dropdown (ASSET accounts only)
- Statement ending date (DatePicker)
- Statement ending balance (CurrencyInput)
- "Begin Reconciliation" button

### Step 2: Clear Transactions

**Left panel: Summary card**
- Statement balance: `$X,XXX.XX`
- GL starting balance: `$X,XXX.XX`
- Cleared balance: `$X,XXX.XX` (updates live as rows are checked)
- Difference: `$X.XX` (red when non-zero; green when zero)
- "Complete Reconciliation" button (disabled while difference ≠ 0)

**Right panel: Transactions table**
- Columns: Date, Description, Debit, Credit, Status, ☐ Clear
- Sorted by date ascending
- Only shows `PENDING` and `CLEARED` entries for the selected account up to the statement date
- Click checkbox → toggles cleared state (local UI state only; not written to Firestore until completion)
- "Select All" / "Deselect All" buttons
- Filter: show uncleared only / show all

### Step 3: Complete

When difference = 0, "Complete Reconciliation" button is enabled.

On click:
1. Confirmation dialog: "Mark X transactions as RECONCILED?"
2. Firestore batch write: update all cleared entries to `status: "RECONCILED"`
3. Write `reconciliationLog` document
4. Show success toast with summary

### Reconciliation History

Expandable section at bottom of `/reconcile`:
- Table of past `reconciliationLogs` for the selected account
- Columns: Date, Statement Balance, GL Balance, Difference, Status
- "MATCHED" rows green; "DISCREPANCY" rows orange
- Click to expand and see the list of unreconciled entry IDs from that run

---

## Chrome Extension Reconciliation

The Chrome extension's "Reconcile" tab scrapes the live RBC account balance and sends it to the app as a pre-filled bank statement balance. This is done via a direct Firestore write (using the extension's Firebase Auth token) to a temporary `reconciliationRequests/{docId}` document:

```typescript
{
  accountShortNumber: "5750",
  bankBalanceCents: 123456,
  requestedAt: Timestamp,
  source: "chrome-extension"
}
```

The app listens for new `reconciliationRequests` documents and pre-fills the reconciliation form with the provided balance, matching the account by `shortNumber`.
