# Spec 07: Reports

## Overview

The reporting module provides three standard financial statements: Trial Balance, Income Statement, and Balance Sheet. Reports are computed by a Cloud Function and stored as pre-computed Firestore documents. The UI reads these documents via `onSnapshot` for real-time updates.

---

## Report Types

| Type | ID Format | Description |
|---|---|---|
| `trial_balance` | `trial-balance-{YYYY-MM}` | All accounts with debit/credit totals; validates debits = credits |
| `income_statement` | `income-statement-{YYYY-MM}` | Revenue vs. expenses for a period; net income |
| `balance_sheet` | `balance-sheet-{YYYY-MM}` | Assets, liabilities, equity at period end |

Annual variants: `trial-balance-{YYYY}`, `income-statement-{YYYY}`, `balance-sheet-{YYYY}`

---

## Report Document Schema

```typescript
{
  id: string,                          // e.g. "trial-balance-2026-04"
  type: "trial_balance" | "income_statement" | "balance_sheet",
  period: string,                      // "YYYY-MM" or "YYYY"
  periodLabel: string,                 // e.g. "April 2026" or "2026"
  status: "computing" | "ready" | "error",
  generatedAt: Timestamp | null,
  errorMessage: string | null,
  data: TrialBalanceData | IncomeStatementData | BalanceSheetData
}
```

---

## On-Demand Recompute

Writing a document to `reportRequests/{id}` triggers the `reportComputer` Cloud Function:

```typescript
{
  type: ReportType,
  period: string,
  requestedAt: Timestamp
}
```

The function:
1. Sets `reports/{reportId}.status = "computing"` (so UI shows spinner)
2. Queries all `journalEntries` for the period
3. Aggregates in-memory
4. Writes the complete data payload to `reports/{reportId}` with `status = "ready"`
5. Deletes the `reportRequests/{id}` document on completion

---

## Trial Balance

### Data Payload

```typescript
interface TrialBalanceData {
  accounts: Array<{
    accountId: string,
    accountName: string,
    accountNumber: string,
    accountType: AccountType,
    accountGroup: string,
    totalDebitCents: number,
    totalCreditCents: number,
    netBalanceCents: number,           // positive = normal balance; negative = contra
  }>,
  grandTotalDebitCents: number,
  grandTotalCreditCents: number,
  isBalanced: boolean,                 // true when grand totals match
}
```

### Computation

For the selected period:
1. Fetch all `journalEntries` where `date >= periodStart AND date <= periodEnd AND status != "void"`
2. For each entry, iterate legs:
   - Accumulate `totalDebitCents` and `totalCreditCents` per `accountId`
3. Join with `accounts` collection to get account metadata
4. Include accounts with zero activity (show all active accounts in the CoA)
5. Compute `grandTotalDebitCents` and `grandTotalCreditCents`
6. Set `isBalanced = (grandTotalDebitCents === grandTotalCreditCents)`

### UI

- Period selector (month/year dropdown)
- "Refresh" button → writes `reportRequests` doc
- Status indicator: spinner while `status === "computing"`, last-generated timestamp when `status === "ready"`
- TanStack Table grouped by `accountType` (expandable groups), then sorted by `accountNumber`
- Subtotal rows per group showing group debit/credit totals
- Grand total row with "Balanced ✓" or "⚠ UNBALANCED" indicator
- Accounts with zero activity shown in light gray (can be toggled off)
- Export to CSV button

---

## Income Statement

### Data Payload

```typescript
interface IncomeStatementData {
  period: string,
  income: Array<{
    accountId: string,
    accountName: string,
    accountNumber: string,
    accountGroup: string,
    amountCents: number,               // net credit balance for income accounts
  }>,
  expenses: Array<{
    accountId: string,
    accountName: string,
    accountNumber: string,
    accountGroup: string,
    amountCents: number,               // net debit balance for expense accounts
  }>,
  totalIncomeCents: number,
  totalExpensesCents: number,
  netIncomeCents: number,              // totalIncomeCents - totalExpensesCents
  comparisonPeriod?: string,           // optional previous period for delta columns
  comparisonNetIncomeCents?: number,
}
```

### Computation

1. Fetch all `journalEntries` for period
2. Accumulate net balance per account:
   - INCOME accounts: net credit balance = `sum(CREDIT) - sum(DEBIT)`
   - EXPENSE accounts: net debit balance = `sum(DEBIT) - sum(CREDIT)`
3. Group expenses by `accountGroup` for subtotals
4. Compute totals and net income

### UI

- Period selector (month / quarter / year)
- Optional comparison period selector
- Two sections: Income and Expenses
- Expenses grouped by category with subtotal per group
- Net Income row (green if positive, red if negative)
- Delta column if comparison period selected (% change)
- Export to CSV

---

## Balance Sheet

### Data Payload

```typescript
interface BalanceSheetData {
  period: string,
  assets: Array<{
    accountId: string,
    accountName: string,
    accountNumber: string,
    accountGroup: string,
    balanceCents: number,              // net debit balance (positive = asset has value)
  }>,
  liabilities: Array<{
    accountId: string,
    accountName: string,
    accountNumber: string,
    accountGroup: string,
    balanceCents: number,              // net credit balance (positive = owe money)
  }>,
  equity: Array<{
    accountId: string,
    accountName: string,
    accountNumber: string,
    balanceCents: number,
  }>,
  totalAssetsCents: number,
  totalLiabilitiesCents: number,
  totalEquityCents: number,
  liabilitiesPlusEquityCents: number,
  isBalanced: boolean,                 // true when totalAssets === liabilitiesPlusEquity
}
```

### Computation

The Balance Sheet shows **cumulative balances from inception** (not just the current period). All journal entries from the beginning of time through `periodEnd` are included.

1. Fetch ALL `journalEntries` where `date <= periodEnd AND status != "void"`
2. Compute net balance per account (lifetime)
3. For EQUITY accounts: include Retained Earnings = sum of all INCOME net − sum of all EXPENSE net from prior periods
4. Validate: `totalAssets === totalLiabilities + totalEquity`

### UI

- Three sections: Assets, Liabilities, Equity
- Each section grouped by `accountGroup` with subtotals
- "Assets = Liabilities + Equity" validation row at bottom (green when balanced)
- Period selector
- Export to CSV

---

## Dashboard Metrics

Not a formal report document, but computed from real-time Firestore listeners:

| Metric | Computation |
|---|---|
| Current Month Income | Sum of all INCOME account credits YTD for current month |
| Current Month Expenses | Sum of all EXPENSE account debits YTD for current month |
| Net Cash (Bank Accounts) | Sum of balances of all Cash & Equivalents ASSET accounts |
| Total Liabilities | Sum of balances of all LIABILITY accounts |
| Net Worth | Total Assets − Total Liabilities |

Dashboard uses `balanceSnapshots` collection for cached values, refreshed whenever reports are recomputed.
