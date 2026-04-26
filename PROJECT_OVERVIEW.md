# Home Accounting App — Project Overview

## Vision

A personal-grade, double-entry home accounting system that replaces Google Sheets as the data store, delivers a QuickBooks-like experience for household finance, and runs at effectively zero cost on Firebase infrastructure.

## Problem Statement

The existing Google Apps Script + Google Sheets implementation suffers from:

- **Infinite GL growth** — the spreadsheet becomes slower as the General Ledger grows unboundedly
- **Fragile infrastructure** — all business logic, data, and UI live inside a spreadsheet
- **No offline access** — requires an internet connection and Google account every session
- **Limited query capability** — complex aggregations (trial balance, period comparisons) are slow and formula-heavy
- **Deployment friction** — changes require `clasp push` and manual verification in the sheet

## Goals

| Goal | Description |
|---|---|
| **Reliable data storage** | Firestore replaces Sheets; documents are durable, indexed, and queryable |
| **Real-time UI** | GL and dashboard update live via Firestore `onSnapshot` — no page refresh needed |
| **Zero operating cost** | Firebase free tier covers all personal finance traffic; Blaze plan required but no charges incurred |
| **Offline capable** | Firestore SDK provides IndexedDB persistence so the app works without a connection |
| **QuickBooks-equivalent features** | Double-entry GL, chart of accounts, bill planner, reconciliation, period reports |
| **Canadian household focus** | Account numbering, CRA tax line references, CCB/RRSP/TFSA/RESP tracking baked in |
| **AI-assisted categorization** | Gemini nightly batch suggests keyword-to-account mappings for uncategorized transactions |
| **Bank import** | CSV import for RBC and other Canadian bank exports; Chrome extension for live RBC scraping |

## Non-Goals

- Multi-tenant / multi-household support (single household, multiple family members share one app instance)
- Public-facing pages or SEO
- Mobile native app (PWA capabilities via Firebase Hosting are sufficient)
- Investment portfolio analytics or market data feeds
- Payroll or invoicing

## Personas

**Primary user: Daniel** — tech-savvy, reviews transactions weekly, wants keyboard-friendly workflows and dense data tables.

**Secondary user: Caysha** — reviews dashboard and bill status; prefers simple, clear summaries over raw GL access.

## Success Criteria

- GL supports 10+ years of household transactions without performance degradation
- Month-end close completes in under 30 seconds
- All current GAS features replicated at parity before decommissioning the Sheets app
- Total infrastructure cost remains at $0/month on Blaze plan

## Relationship to Existing GAS App

The Google Apps Script + Sheets application remains the system of record until this app reaches Phase 2 parity (core GL + import). The two systems run in parallel during migration. The Chrome extension endpoint is updated in Phase 4 to point to the new app.

The GAS codebase is the **reference implementation** for all business rules. When this spec is ambiguous, defer to the behaviour of the GAS app.
