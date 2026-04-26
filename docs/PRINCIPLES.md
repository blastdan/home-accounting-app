# Principles

Engineering principles and coding standards for the Home Accounting App.

---

## 1. Domain First

The `src/domain/` layer is the heart of the application. It must:

- Contain **zero** imports from Firebase, React, or any UI library
- Be fully exercisable by Vitest unit tests with no mocking of infrastructure
- Encode all business rules — the domain is the specification

When in doubt about a business rule, the domain tests are the oracle.

---

## 2. Money is Always Integers

**Never** use floating-point arithmetic on monetary values.

- All Firestore fields that represent money are named `*Cents` and stored as **integers** (e.g. `amountCents: 1234` = $12.34)
- Use `dinero.js` Dinero objects for arithmetic in the domain layer
- Use `formatCents(n: number): string` from `src/lib/money.ts` for display
- Zod schemas for monetary fields use `z.number().int().nonnegative()`

```ts
// ✅ Correct
const total = add(dinero({ amount: 1000, currency: CAD }), dinero({ amount: 250, currency: CAD }));

// ❌ Never do this
const total = 10.00 + 2.50; // float drift risk
```

---

## 3. Double-Entry Invariant is Enforced at the Domain Layer

Every `JournalEntry` must satisfy:

```
sum(legs where type === "DEBIT", amountCents) === sum(legs where type === "CREDIT", amountCents)
```

This invariant is checked:
1. In the `JournalEntry` domain model's `validate()` method
2. In the Zod schema used by the journal entry form (via `z.superRefine()`)
3. The UI's submit button is disabled while the entry is unbalanced

The Firestore repository does **not** re-validate the invariant — it trusts the domain layer.

---

## 4. All Amounts Are Positive

A `Posting` (leg of a journal entry) stores a positive `amountCents` and a `type` of `DEBIT` or `CREDIT`. The sign is never embedded in the amount.

```ts
// ✅ Correct: a $50 expense
entry.addDebit("Groceries", 5000);      // $50.00 debit to Groceries
entry.addCredit("Chequing - RBC", 5000); // $50.00 credit to Chequing

// ❌ Wrong: negative amounts
entry.addDebit("Groceries", -5000); // Guard.againstNonPositive will throw
```

---

## 5. Repository Pattern — Interfaces in Domain, Implementations in Infrastructure

Domain code only imports from `src/domain/repositories/`. It never imports from `src/infrastructure/`.

```
src/domain/repositories/ILedgerRepository.ts       ← interface
src/infrastructure/firestore/FirestoreLedgerRepository.ts ← implementation
```

Application use-cases receive repository instances via constructor injection.

---

## 6. Zod Schemas Are the Single Source of Validation Truth

- All external data (form inputs, CSV rows, Firestore reads) is parsed through a Zod schema before entering the domain
- Zod schemas live in `src/domain/validation/schemas/`
- `react-hook-form` uses `zodResolver` — no separate validation logic in components
- Error messages are defined in the Zod schema, not scattered across components

---

## 7. TypeScript Strict Mode

`tsconfig.json` enables `"strict": true`. No `any` types except in generated code or explicit escape hatches with a `// eslint-disable-next-line` comment and explanation.

Use Zod's `z.infer<typeof Schema>` to derive TypeScript types from schemas to avoid type/schema drift.

---

## 8. No Business Logic in React Components

Route components and feature components do not contain business logic. They:
- Call application use-case functions
- Bind result state to UI
- Handle loading/error states

Business logic lives in `src/domain/` (pure) or `src/application/` (orchestration).

---

## 9. Real-Time Over Polling

Prefer Firestore `onSnapshot` listeners over one-shot reads for data that the user expects to update live (GL, staging, dashboard, bills).

Use one-shot `getDoc`/`getDocs` only for:
- Lookups that only happen during form submission
- Background processes (Cloud Functions)

---

## 10. Fail Loudly in Development, Gracefully in Production

- Use `Guard.ts` assertion functions in domain constructors — they throw `Error` immediately if preconditions fail
- In production UI, wrap route components in React Error Boundaries with a user-friendly fallback
- Cloud Functions log all errors to Cloud Logging; errors never silently swallow

---

## 11. Naming Conventions

| Thing | Convention | Example |
|---|---|---|
| TypeScript types/interfaces | PascalCase | `JournalEntry`, `ILedgerRepository` |
| Enums | PascalCase (enum name), SCREAMING_SNAKE (values) | `AccountType.ASSET` |
| Zod schemas | camelCase with `Schema` suffix | `journalEntrySchema` |
| Firestore collections | camelCase plural | `journalEntries`, `billSchedules` |
| Firestore document IDs | domain-prefixed with padding | `JE-202604-001`, `BS-001` |
| Money fields | camelCase with `Cents` suffix | `amountCents`, `fixedAmountCents` |
| React components | PascalCase | `GLTable`, `BillOccurrenceRow` |
| Custom hooks | `use` prefix, camelCase | `useFirestore`, `useAuth` |
| Route files | kebab-case | `gl.tsx`, `reports.$type.tsx` |

---

## 12. Account Numbering Convention

The Chart of Accounts follows a 4-digit numbering scheme:

| Range | Type | Normal Balance |
|---|---|---|
| 1000–1999 | ASSET | DEBIT |
| 2000–2999 | LIABILITY | CREDIT |
| 3000–3999 | EQUITY | CREDIT |
| 4000–4999 | INCOME | CREDIT |
| 5000–6999 | EXPENSE | DEBIT |
| 9000–9999 | Uncategorized sentinels | — |

Accounts `9000` (EXPENSE_UNCATEGORIZED) and `9010` (INCOME_UNCATEGORIZED) are system-reserved and cannot be deleted.

---

## 13. CSV Import Safety

Every row parsed from a bank CSV must pass Zod schema validation before being inserted into the staging collection. Rows that fail validation are collected into an `importErrors` array returned to the UI — they are never silently dropped.

---

## 14. Testing Requirements

- All domain models and domain services must have unit tests in `src/domain/**/*.test.ts`
- Application use-cases are tested with in-memory repository stubs
- UI components are not required to have tests (prefer domain + application coverage)
- All tests run with `vitest run` — no slow I/O, no network, no Firebase emulator required for unit tests
