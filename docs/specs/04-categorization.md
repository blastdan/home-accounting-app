# Spec 04: Categorization & Mappings

## Overview

The categorization system automatically suggests a target GL account for imported bank transactions based on keyword rules. This replaces manual account selection for recurring transactions (e.g. "NETFLIX" always maps to "Streaming & Subscriptions").

---

## Categorization Rule Fields

| Field | Type | Rules |
|---|---|---|
| `id` | string | Firestore auto-ID |
| `keyword` | string | Case-insensitive substring; min 2 chars |
| `targetAccountId` | string | FK to `accounts/{id}`; must be active |
| `direction` | `"debit"` \| `"credit"` \| `"any"` | Limits matching to one direction; use `"any"` for vendor names |
| `payeeGroup` | string \| null | Optional label for grouping (e.g. "Grocery Stores") |
| `priority` | integer | 0–100; higher = checked first; default 50 |
| `isActive` | boolean | Inactive rules are skipped |

---

## Matching Algorithm

`CategorizationPolicy.categorize(normalizedDescription, amountCents, sourceAccount)`:

1. Load all active rules sorted by `priority` descending, then `keyword` length descending (longer keywords are more specific)
2. Determine transaction direction:
   - If `sourceAccount.type === "ASSET"` and `amountCents < 0`: `"credit"` (income to asset)
   - If `sourceAccount.type === "ASSET"` and `amountCents > 0`: `"debit"` (expense from asset)
   - If `sourceAccount.type === "LIABILITY"`: `"debit"` (charge to liability = expense)
3. For each rule:
   - Skip if `rule.isActive === false`
   - Skip if `rule.direction !== "any"` and `rule.direction !== txDirection`
   - Check if `normalizedDescription.toLowerCase().includes(rule.keyword.toLowerCase())`
   - If match: return `{ accountId: rule.targetAccountId, ruleId: rule.id, confidence: 1.0 }`
4. If no match: return `{ accountId: UNCATEGORIZED_SENTINEL, ruleId: null, confidence: 0.0 }`

### Confidence Levels

| Level | Range | Resulting Status |
|---|---|---|
| Rule match | 1.0 | `Ready` (auto-approved) |
| Gemini high | ≥ 0.85 | `AI Reviewed` |
| Gemini low | < 0.85 | `Needs Review` |
| No match | 0.0 | `Needs Review` with sentinel account |

---

## Seeded Mapping Rules

The following default rules are created on first setup. They cover common Canadian household payees:

| Keyword | Target Account | Direction |
|---|---|---|
| Netflix | Streaming & Subscriptions | any |
| Spotify | Streaming & Subscriptions | any |
| Rogers | Internet | any |
| Bell Canada | Internet | any |
| Telus | Cell Phone | any |
| Hydro | Electricity | any |
| Enbridge | Gas & Heating | any |
| Loblaws | Groceries | debit |
| Metro | Groceries | debit |
| Sobeys | Groceries | debit |
| Costco | Groceries | debit |
| Tim Hortons | Dining Out | debit |
| Starbucks | Dining Out | debit |
| McDonald | Dining Out | debit |
| Amazon | Miscellaneous | debit |
| SDM | Pharmacy | debit |
| Shoppers Drug | Pharmacy | debit |
| Esso | Fuel | debit |
| Petro-Canada | Fuel | debit |
| Shell | Fuel | debit |
| E-Transfer | E-Transfer In | credit |
| CCB | Canada Child Benefit | credit |
| CRA | GST/HST Credit | credit |
| Interest | Bank Fees | debit |
| Monthly Fee | Bank Fees | debit |

---

## Mappings UI

### Mappings Table (`/mappings` or tab within Accounts)

**Columns:**
- Keyword
- Target Account (account name + number)
- Direction (badge)
- Priority (editable inline)
- Active (toggle)
- Actions (Edit, Delete)

**Sorting:** Priority descending (default)

**Actions:**
- "New Rule" button → opens new rule form/modal
- Inline priority edit (number input, saves on blur)
- Active toggle (immediate Firestore update)
- Delete: confirmation dialog; cannot delete if it would leave matching transactions without a rule

### New/Edit Rule Form

**Fields:**
- Keyword* (text input; shown with "This matches X staged transactions" live count)
- Target Account* (searchable account selector; excludes sentinels)
- Direction* (radio: Any / Debit only / Credit only)
- Payee Group (optional text; suggestions from existing groups)
- Priority (number input, 0–100, default 50)
- Active (checkbox)

### Rule Tester

Below the form: a text field "Test a description" that runs `DescriptionNormalizer` + `CategorizationPolicy` live and shows:
- Normalized form of the input
- Which rule matched (if any)
- The suggested account

---

## Gemini Mapping Suggestions

After the nightly `geminiCategorizer` Cloud Function runs, it may write new rule suggestions to `mappingSuggestions/{id}`:

```typescript
{
  suggestedKeyword: string,
  suggestedAccountId: string,
  basedOnTransactionIds: string[],
  confidence: number,
  status: "pending" | "accepted" | "rejected"
}
```

These appear in the Mappings UI as a "Suggestions" section:
- Keyword, suggested account, number of transactions it would affect
- "Accept" → creates a new mapping rule with the suggested values
- "Reject" → sets `status: "rejected"`; suggestion disappears
