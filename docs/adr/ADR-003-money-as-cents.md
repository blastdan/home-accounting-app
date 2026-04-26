# ADR-003: Store monetary amounts as integer cents

**Status:** Accepted  
**Date:** 2026-04-26

## Context

Financial applications require exact decimal arithmetic. IEEE 754 floating-point (JavaScript's `number` type) cannot represent `0.1 + 0.2` exactly, leading to rounding errors that accumulate over many transactions.

## Decision

All monetary values are stored as **integer cents** (e.g., $12.34 → `1234`). The `dinero.js` v2 library is used for all arithmetic on monetary values in the domain layer.

## Rationale

- Integer arithmetic is exact — no floating-point drift
- Firestore stores numbers as 64-bit floats, but integers within the safe integer range (`Number.MAX_SAFE_INTEGER = 2^53 - 1`) are represented exactly
- `$9,007,199,254,740,991` (the max safe integer) = `$90 trillion` when interpreted as cents — sufficient for any household balance
- `dinero.js` v2 enforces the integer model and provides `add`, `subtract`, `multiply`, `allocate` operations without rounding errors
- Field naming convention (`*Cents`) makes the representation explicit at every call site

## Consequences

- All Firestore document fields holding money are named with the `Cents` suffix: `amountCents`, `fixedAmountCents`, `balanceCents`
- Zod schemas use `z.number().int().nonnegative()` for monetary fields
- Display formatting (e.g., `$12.34`) happens only at the presentation layer via `formatCents()` in `src/lib/money.ts`
- CSV import converts decimal strings (`"12.34"`) to cents (`1234`) via `parseCentsFromString()` before any storage
