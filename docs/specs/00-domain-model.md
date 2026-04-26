# Spec 00: Domain Model

This document is the authoritative reference for all domain concepts, types, and business rules. All other specs reference this document.

---

## Core Accounting Equation

```
Assets = Liabilities + Equity
```

This equation must hold at all times. The system enforces it through the double-entry rule: every journal entry must have equal total debits and total credits.

---

## Account Types

| Type | Normal Balance | Description |
|---|---|---|
| `ASSET` | DEBIT | Things owned (cash, investments, property) |
| `LIABILITY` | CREDIT | Things owed (credit cards, mortgage, HELOC) |
| `EQUITY` | CREDIT | Net worth (opening balances, retained earnings) |
| `INCOME` | CREDIT | Money received (salary, investment income, transfers) |
| `EXPENSE` | DEBIT | Money spent (housing, food, utilities, etc.) |

**Normal balance** means the side that increases the account. For an ASSET account, a debit increases the balance; a credit decreases it. For a LIABILITY account, a credit increases the balance.

### Debit/Credit Effect on Account Balance

| Account Type | Debit Effect | Credit Effect |
|---|---|---|
| ASSET | Increases balance | Decreases balance |
| LIABILITY | Decreases balance | Increases balance |
| EQUITY | Decreases balance | Increases balance |
| INCOME | Decreases balance | Increases balance |
| EXPENSE | Increases balance | Decreases balance |

---

## Account Number Ranges

| Range | Account Type |
|---|---|
| 1000–1999 | ASSET |
| 2000–2999 | LIABILITY |
| 3000–3999 | EQUITY |
| 4000–4999 | INCOME |
| 5000–6999 | EXPENSE |
| 9000–9999 | Uncategorized sentinels (system-reserved) |

### Account Groups (within each type)

**ASSET groups:** Cash & Equivalents, Savings & Investments, Real Estate, Vehicles, Other Assets

**LIABILITY groups:** Credit Cards, Mortgage, Other Liabilities

**EQUITY groups:** Equity

**INCOME groups:** Employment Income, Investment Income, Government Transfers, Other Income

**EXPENSE groups:** Housing, Transportation, Food, Utilities, Health, Family & Children, Personal, Entertainment, Pets, Financial, Home Office

---

## Journal Entry

A **journal entry** (JE) records a financial event using the double-entry method. It consists of:
- A header with metadata (date, description, ID, tags, hash, status)
- Two or more **postings** (legs), where `sum(DEBIT amountCents) === sum(CREDIT amountCents)`

### Journal Entry ID Format

```
JE-YYYYMM-NNN
```

- `YYYY` = 4-digit year
- `MM` = 2-digit month (zero-padded)
- `NNN` = 3-digit sequential number within the month (zero-padded), starting at `001`

Examples: `JE-202604-001`, `JE-202604-002`, `JE-202512-099`

The sequence resets to `001` at the start of each new month.

### Reconciliation Status

| Status | Description |
|---|---|
| `PENDING` | Entry has been posted but not yet matched against a bank statement |
| `CLEARED` | Entry appears on the bank statement (default for imported transactions) |
| `RECONCILED` | Entry has been formally reconciled during month-end close |

### Hash

The **deduplication hash** is a SHA-256 digest of:
```
date|normalizedDescription|amountCents|sourceAccountId
```

A hash collision means the transaction was already imported. Duplicate hashes are silently skipped during import. The hash is stored on both `StagedTransaction` and `JournalEntry`.

---

## Posting

A single line in a journal entry.

| Field | Type | Rules |
|---|---|---|
| `accountId` | string | Must reference an existing, active account |
| `accountName` | string | Snapshot of account name at time of posting |
| `accountNumber` | string | Snapshot of account number at time of posting |
| `type` | `DEBIT` \| `CREDIT` | |
| `amountCents` | integer | Must be > 0 |

---

## Staged Transaction

A **staged transaction** is a raw bank transaction that has been imported but not yet posted to the General Ledger. It goes through a review workflow before being approved (posted) or rejected.

### Staging Status Machine

```
              ┌───────────────────────────────────┐
              │                                   │
    import → NEEDS_REVIEW ──────→ AI_REVIEWED ──→ READY ──→ (posted to GL → deleted)
                    │                  │             │
                    └──────────────────┴─────────────┴──→ CLOSED_ACCOUNT (terminal)
```

| Status | Description |
|---|---|
| `Needs Review` | Default on import when no mapping rule matched, or mapping is ambiguous |
| `AI Reviewed` | Gemini has suggested a categorization; human must confirm |
| `Ready` | Categorization confirmed; ready to post to GL |
| `Closed Account` | Transaction rejected / will not be posted |

**Allowed transitions:**

| From | To (allowed) |
|---|---|
| `Needs Review` | `Ready`, `AI Reviewed`, `Closed Account` |
| `AI Reviewed` | `Ready`, `Closed Account` |
| `Ready` | `Closed Account` |
| `Closed Account` | *(terminal — no outbound transitions)* |

---

## Money

- All amounts stored as **integer cents** (e.g., `$12.34` → `1234`)
- Use `dinero.js` v2 for all arithmetic
- All amounts are positive; the sign is conveyed by `PostingType` (`DEBIT` or `CREDIT`)
- Currency: CAD (Canadian Dollars) is the only supported currency

---

## Categorization Rule

A keyword-based mapping from bank description patterns to GL accounts.

| Field | Description |
|---|---|
| `keyword` | Substring matched (case-insensitive) against the normalized description |
| `targetAccountId` | The GL account to assign as `targetAccountId` |
| `direction` | `debit`, `credit`, or `any` — limits matching to debit-only or credit-only transactions |
| `payeeGroup` | Optional label grouping related payees (e.g., "Grocery Stores") |
| `priority` | Higher number = checked first; allows specific rules to override general ones |

Matching algorithm:
1. Sort active rules by `priority` descending
2. For each rule, check if `keyword` appears in `normalizedDescription` (case-insensitive) and `direction` matches the transaction direction
3. Return the first matching rule's `targetAccountId`
4. If no match: return `EXPENSE_UNCATEGORIZED` (9000) for expenses or `INCOME_UNCATEGORIZED` (9010) for income

---

## Balance Snapshot

A point-in-time record of an account's balance, used to avoid re-scanning the full GL on every balance query.

| Field | Description |
|---|---|
| `accountId` | The account |
| `periodEnd` | Last day of the computed period (`YYYY-MM-DD`) |
| `balanceCents` | Net balance in cents at period end (signed: negative for liability/equity if debit-heavy) |
| `computedAt` | Timestamp of computation |

Snapshots are recomputed whenever the report for a period is regenerated.

---

## System-Reserved Accounts

The following accounts are created during setup and **cannot be modified or deleted**:

| Number | Name | Type | Purpose |
|---|---|---|---|
| 9000 | `EXPENSE_UNCATEGORIZED` | EXPENSE | Fallback for unmatched expense transactions |
| 9010 | `INCOME_UNCATEGORIZED` | INCOME | Fallback for unmatched income transactions |

---

## Canadian Household Context

The Chart of Accounts is seeded with accounts specific to a Canadian household:

- **TFSA, RRSP, RESP** — registered accounts with CRA tax line references
- **CCB, GST/HST Credit** — government transfer income (CRA Line 11700)
- **CRA Tax Refund / Balance Owing** — annual tax settlement accounts
- **CCED (Child Care Expense Deduction)** — Daycare and Babysitting tagged for CRA Line 21400
- **T2200 Home Office** — home office expense deduction accounts (CRA Line 22900)
- **DB Pension** — defined benefit pension accrued value

All CRA tax line references are stored in the account `description` field for reference during tax preparation.
