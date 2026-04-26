# Spec 01: Chart of Accounts

## Overview

The Chart of Accounts (CoA) is the master list of all accounts available for use in journal entries. It defines the structure of the household's financial records.

---

## Account Fields

| Field | Type | Required | Rules |
|---|---|---|---|
| `id` | string | Yes | Firestore auto-ID |
| `name` | string | Yes | Unique within the user's CoA; max 100 chars |
| `number` | string | Yes | Unique; 4-digit string (e.g. `"1110"`); within the range for its type |
| `group` | string | Yes | Must be one of the valid groups for the account type (see below) |
| `type` | AccountType | Yes | `ASSET`, `LIABILITY`, `EQUITY`, `INCOME`, or `EXPENSE` |
| `isActive` | boolean | Yes | Defaults to `true`; `false` = archived |
| `shortNumber` | string \| null | No | Last 4 digits of bank account number; used for transaction matching |
| `description` | string | No | Human-readable description; max 500 chars |

### Valid Groups by Type

```
ASSET:     "Cash & Equivalents", "Savings & Investments", "Real Estate",
           "Vehicles", "Other Assets"

LIABILITY: "Credit Cards", "Mortgage", "Other Liabilities"

EQUITY:    "Equity"

INCOME:    "Employment Income", "Investment Income", "Government Transfers",
           "Other Income"

EXPENSE:   "Housing", "Transportation", "Food", "Utilities", "Health",
           "Family & Children", "Personal", "Entertainment", "Pets",
           "Financial", "Home Office", "Uncategorized"
```

---

## Business Rules

1. **Account number uniqueness**: No two accounts can share the same `number`.
2. **Account number range**: The `number` must fall within the valid range for its `type` (see domain model spec).
3. **System accounts are immutable**: Accounts with numbers `9000` and `9010` cannot be edited, deactivated, or deleted.
4. **Soft delete only**: Accounts are never hard-deleted. Set `isActive: false` to archive. Archived accounts still appear in historical GL entries.
5. **Prevent deactivation with balances**: An account with a non-zero balance cannot be deactivated. The UI must show the current balance and prompt the user to zero it first.
6. **Name must be unique**: Two accounts cannot share the same name (case-insensitive comparison).

---

## Seed Data

On first-time setup, the following 95 accounts are created automatically. See `account-seed.csv` in the reference implementation for the full list. Summary:

| Range | Count | Type | Notable accounts |
|---|---|---|---|
| 1110–1200 | 10 | ASSET (Cash) | Chequing RBC, USD RBC, sinking funds, emergency fund |
| 1210–1250 | 5 | ASSET (Investments) | TFSA (×2), RRSP, DB Pension, RESP |
| 1310 | 1 | ASSET (Real Estate) | Home (Primary Residence) |
| 1410 | 1 | ASSET (Vehicles) | Ford Fusion 2019 |
| 1510 | 1 | ASSET (Other) | Accounts Receivable |
| 2110–2120 | 2 | LIABILITY (Credit Cards) | RBC Visa, BMO Mastercard |
| 2310–2410 | 3 | LIABILITY | Mortgage, HELOC, Accounts Payable |
| 3010–3020 | 2 | EQUITY | Opening Balances, Retained Earnings |
| 4110–4440 | 12 | INCOME | Employment (×4), investments, CCB, GST credit, CRA refunds, e-transfer, reimbursement, gift |
| 5110–6230 | 56 | EXPENSE | Housing, Transportation, Food, Utilities, Health, Family, Personal, Entertainment, Pets, Financial, Home Office |
| 9000, 9010 | 2 | Sentinels | EXPENSE_UNCATEGORIZED, INCOME_UNCATEGORIZED |

---

## Zod Schema

```typescript
export const accountSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1).max(100),
  number: z.string().regex(/^\d{4}$/),
  group: z.string().min(1),
  type: z.enum(['ASSET', 'LIABILITY', 'EQUITY', 'INCOME', 'EXPENSE']),
  isActive: z.boolean().default(true),
  shortNumber: z.string().max(10).nullable().default(null),
  description: z.string().max(500).default(''),
});

export type Account = z.infer<typeof accountSchema>;
```

---

## UI Specification

### Account List (`/accounts`)

**Table columns (default visible):**
- Account Number (sortable, default sort ascending)
- Account Name (sortable)
- Group
- Type (with color badge: blue=ASSET, red=LIABILITY, purple=EQUITY, green=INCOME, orange=EXPENSE)
- Balance (current balance from latest snapshot)
- Active (toggle)
- Actions (Edit, Deactivate)

**Filters:**
- Type multi-select
- Group multi-select  
- Active/Archived/All toggle (default: Active)

**Actions:**
- "New Account" button → `/accounts/new`
- Click row name → edit inline or navigate to edit form
- "Seed default accounts" button shown only when CoA is empty

### New/Edit Account Form (`/accounts/new`, `/accounts/:id/edit`)

**Fields:**
- Account Name* (text input)
- Account Number* (4-digit number input; auto-suggests next available in range for type)
- Account Type* (select: ASSET, LIABILITY, EQUITY, INCOME, EXPENSE)
- Account Group* (select; options filtered by selected type)
- Short Number (optional text input; shown only for ASSET bank accounts)
- Description (textarea)
- Active (checkbox; checked by default)

**Validation:**
- Name uniqueness check (async, debounced)
- Number uniqueness check (async, debounced)
- Number range check vs. type
- System accounts (9000, 9010): all fields disabled

**On save:** writes to Firestore, redirects to account list, shows success toast.
