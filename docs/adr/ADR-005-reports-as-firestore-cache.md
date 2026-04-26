# ADR-005: Reports computed by Cloud Functions and cached in Firestore

**Status:** Accepted  
**Date:** 2026-04-26

## Context

Financial reports (Balance Sheet, Income Statement, Trial Balance) require aggregating all journal entries for a period across all accounts. In a relational database this is a single SQL query. In Firestore, it requires fetching all entries for the period and aggregating in-memory.

Options considered:
1. **Compute in-browser on demand** — fetch all entries and aggregate in the client
2. **Compute in a Cloud Function and cache in Firestore** — precompute + store result
3. **BigQuery export** — export Firestore to BigQuery for SQL aggregation
4. **Looker Studio** — current GAS app uses this for reporting

## Decision

**Cloud Functions compute reports and store results in Firestore `reports/` collection.**

The client reads the pre-computed `reports/{id}` document via `onSnapshot`.

## Rationale

**vs. in-browser computation:**  
Fetching all GL entries (potentially thousands of documents) in the browser is expensive in Firestore read quota and slow. A household with 5 years of weekly transactions could have ~10,000+ entries. This would burn through the free-tier read quota (50K/day) on a single report load.

**vs. BigQuery:**  
BigQuery introduces cost ($5/TB queried) and operational complexity (export pipeline, separate service). Overkill for personal finance at household data volumes.

**vs. Looker Studio:**  
Looker Studio requires ongoing maintenance of the data connector and a dependency on a Google service we want to remove.

**Firestore-as-cache advantages:**
- Report documents are small (a monthly trial balance is a few KB)
- `onSnapshot` means the UI receives the result the moment the Cloud Function writes it — no polling
- The `status` field (`"computing"` → `"ready"`) provides built-in loading state tracking
- On-demand recompute is triggered by writing a `reportRequests/{id}` document (Firestore trigger)
- Scheduled recompute via Cloud Scheduler (nightly for current period)

## Consequences

- Reports may be up to ~24 hours stale for past periods (acceptable for personal finance)
- Current period reports can be refreshed on demand via the "Refresh" button
- Cloud Functions must be deployed to compute reports (requires Blaze plan)
- `reports/{id}` documents are overwritten on recomputation; no report history is kept
