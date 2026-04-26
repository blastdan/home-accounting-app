# Spec 05: Bill Planner

## Overview

The Bill Planner tracks recurring household financial obligations. It stores master bill definitions (schedules) and generates concrete payment instances (occurrences) for each billing period. It provides visibility into upcoming, overdue, and paid bills.

---

## Bill Frequency Values

| Value | Description |
|---|---|
| `Weekly` | Every 7 days |
| `Bi-Weekly` | Every 14 days |
| `Monthly` | Same day each month (anchored to `dueDayOfMonth`) |
| `Bi-Monthly` | Every 2 months |
| `Quarterly` | Every 3 months |
| `Semi-Annually` | Every 6 months |
| `Yearly` | Once per year |
| `One-Time` | Single occurrence; schedule becomes inactive after the occurrence is resolved |

---

## Bill Status Values

| Value | Description |
|---|---|
| `Upcoming` | Scheduled; due date is more than `warningDays` away |
| `Due Soon` | Due date is within `warningDays` (default: 7 days) |
| `Overdue` | Due date has passed; not yet paid or skipped |
| `Paid` | Marked as paid; `paidDate` and actual `amountCents` set |
| `Skipped` | Intentionally skipped for this cycle (e.g. auto-debited from a different account) |
| `Estimated` | Variable-amount bill; amount not yet confirmed for this cycle |

---

## BillSchedule Fields

| Field | Type | Rules |
|---|---|---|
| `id` | string | `BS-NNN` format, padded to 3 digits |
| `name` | string | Required; max 100 chars |
| `category` | string | GL account name (expense account, e.g. "Internet") |
| `frequency` | BillFrequency | Required |
| `startDate` | Timestamp | First due date; required |
| `endDate` | Timestamp \| null | Optional; contract/lease expiry |
| `isVariable` | boolean | `true` for bills with varying amounts (electricity, water) |
| `fixedAmountCents` | integer \| null | Required when `isVariable === false` |
| `typicalAmountCents` | integer \| null | Estimate used for variable bills (sinking fund math) |
| `paymentAccount` | string | GL account used to pay (e.g. "Chequing - RBC") |
| `dueDayOfMonth` | integer \| null | 1–28; anchor for monthly+ frequency |
| `isActive` | boolean | `false` = archived; occurrences stop generating |
| `warningDays` | integer | Days before due date = "Due Soon" threshold; default 7 |
| `billerAccountNumber` | string \| null | Account/customer number at the biller |
| `notes` | string | Free text |

---

## BillOccurrence Fields

| Field | Type | Rules |
|---|---|---|
| `id` | string | Firestore auto-ID |
| `scheduleId` | string | FK to `billSchedules/{id}` |
| `dueDate` | Timestamp | |
| `amountCents` | integer \| null | Actual amount; `null` for estimated variable bills |
| `status` | BillStatus | |
| `linkedEntryId` | string \| null | FK to `journalEntries/{id}` when paid via the app |
| `paidDate` | Timestamp \| null | When the payment was recorded |
| `notes` | string | |

---

## Occurrence Generation

`generateOccurrences(schedule: BillSchedule, fromDate: Date, toDate: Date): BillOccurrence[]`

Generates occurrence objects for the given date range. Does not write to Firestore — the caller decides whether to persist.

**Generation rules:**
- Start from `max(schedule.startDate, fromDate)`, step forward by frequency interval
- Stop at `min(schedule.endDate ?? toDate, toDate)`
- For `Monthly` and longer: anchor to `schedule.dueDayOfMonth`. If the month has fewer days (e.g., Feb 28 for day 31), use the last day of that month
- For `One-Time`: generate exactly one occurrence at `schedule.startDate`
- Skip dates that already have a persisted occurrence in Firestore

**Status assignment at generation time:**
- `dueDate > today + warningDays`: `Upcoming`
- `dueDate >= today && dueDate <= today + warningDays`: `Due Soon`
- `dueDate < today`: `Overdue`
- `isVariable && fixedAmountCents === null`: `Estimated`

**Lookahead horizon:** Generate occurrences 3 months ahead on a rolling basis. The `billNotifier` Cloud Function runs daily and generates any missing upcoming occurrences.

---

## Sinking Fund Helper

For annual or semi-annual bills (e.g., property tax, vehicle insurance), the UI shows a monthly transfer suggestion:

```
monthlyTransfer = (typicalAmountCents * occurrencesPerYear) / 12
```

This is displayed as an informational annotation on the bill detail page, not a separate transaction type.

---

## Marking a Bill as Paid

`MarkBillPaidUseCase(occurrenceId, actualAmountCents, paymentDate, createGlEntry)`:

1. Load the occurrence and its parent schedule
2. If `createGlEntry === true`:
   - Resolve payment account (schedule's `paymentAccount`)
   - Resolve expense account (schedule's `category`)
   - Create a `JournalEntry` with debit expense / credit payment account
   - Set `occurrence.linkedEntryId` to the new JE ID
3. Set `occurrence.status = "Paid"`
4. Set `occurrence.paidDate = paymentDate`
5. Set `occurrence.amountCents = actualAmountCents`
6. Write to Firestore (batch: occurrence update + optional JE write)

---

## Bill Planner UI

### Bills List (`/bills`)

**Grouped by status (priority order):** Overdue → Due Soon → Upcoming → Paid (this month) → Skipped

**Columns:**
- Name
- Amount (fixed) or "Variable" badge
- Frequency badge
- Next Due Date
- Status badge (color-coded)
- Payment Account
- Actions (Pay, Skip, Edit, Archive)

**Filters:**
- Active / Archived / All toggle
- Frequency filter
- Search by name

### New Bill Form (`/bills/new`)

**Fields:**
- Name* (text)
- Expense Account* (searchable account selector; EXPENSE type only)
- Frequency* (select)
- Amount Type: Fixed / Variable (radio toggle)
  - If Fixed: Amount* (CurrencyInput)
  - If Variable: Typical Amount (CurrencyInput; optional; for sinking fund display)
- Start Date* (DatePicker)
- End Date (DatePicker; optional)
- Due Day of Month (number 1–28; shown for Monthly+ frequencies)
- Payment Account (searchable account selector; ASSET type preferred)
- Warning Days (number; default 7)
- Biller Account Number (text; optional)
- Notes (textarea)

### Bill Detail (`/bills/:id`)

- Summary card (all schedule fields; edit button)
- Occurrence timeline table
  - Due Date, Amount, Status, Paid Date, GL Entry link, Notes, Actions
  - Past 3 months + next 3 months by default
  - "Mark as Paid" button → opens payment modal
  - "Mark as Skipped" button → confirmation
  - "Link to GL Entry" button → select an existing GL entry to link manually

### Mark as Paid Modal

- Payment Date* (DatePicker; defaults to today)
- Amount* (CurrencyInput; pre-filled with `fixedAmountCents` or `typicalAmountCents`)
- "Create GL entry automatically" checkbox (default: checked)
- If unchecked: no GL entry is created; occurrence marked paid only

### Notification Settings (per-bill override)

On the bill detail page, a "Notifications" section shows:
- Warning Days (editable; overrides schedule default)
- Email notifications: On / Off toggle
