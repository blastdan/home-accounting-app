# ADR-004: Use shadcn/ui over Mantine for UI components

**Status:** Accepted  
**Date:** 2026-04-26

## Context

The application requires a comprehensive UI component library for financial dashboards, data tables, forms, and modals. Two candidates were evaluated:

1. **Mantine** (`@mantine/core`) — full-featured component library with batteries included
2. **shadcn/ui** — a distribution model where components are copied into the project source

## Decision

Use **shadcn/ui** with Tailwind CSS.

## Rationale

**Mantine v9 requires React 19** — this couples the UI library choice to the React version and makes future upgrades contingent on Mantine's release cadence.

**shadcn/ui advantages:**
- Components are copied into `src/components/ui/` — you own the source and can modify freely
- No upstream API changes that break your customizations
- Tailwind-native; consistent with Vite/React ecosystem defaults
- The shadcn + TanStack Table DataTable recipe is the most documented pattern for complex financial tables
- Built on Radix UI primitives (fully accessible)
- ~3.88M weekly downloads (more popular than Mantine)

**shadcn/ui tradeoffs acknowledged:**
- No built-in DatePicker — mitigated by `react-day-picker` (already a shadcn dependency)
- No built-in currency/number input — mitigated by a custom `CurrencyInput` component in `src/components/ui/`
- More initial assembly than Mantine for a full feature set

## Consequences

- `npx shadcn@latest add <component>` adds components to `src/components/ui/`
- `react-day-picker` is added as a direct dependency for date inputs
- A `CurrencyInput` component is implemented in Phase 1 to handle formatted money entry
- All UI components use Tailwind utility classes; no CSS Modules or styled-components
