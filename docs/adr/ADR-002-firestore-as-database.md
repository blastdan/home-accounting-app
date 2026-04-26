# ADR-002: Use Firestore (Native Mode) as the primary database

**Status:** Accepted  
**Date:** 2026-04-26

## Context

The existing system uses Google Sheets as a database. This must be replaced with a proper persistent store. Options considered:

1. **Google Cloud Datastore** — the original proposal
2. **Firestore (Native Mode)** — Datastore's successor
3. **Cloud SQL (PostgreSQL)** — relational database
4. **PlanetScale / Turso / Neon** — serverless relational databases

## Decision

Use **Firestore (Native Mode)**.

## Rationale

**vs. Datastore:**  
Firestore is Datastore's evolution. It has a richer query API (no need to pre-declare all composite indexes), first-class real-time listeners, web/mobile offline persistence, and the same GCP-native IAM integration. Datastore does not have real-time capabilities.

**vs. Cloud SQL:**  
Cloud SQL's smallest instance (~$7–10/month) does not scale to zero. It runs 24/7. The goal is $0/month operating cost, which Cloud SQL cannot achieve.

**vs. Serverless relational (PlanetScale, Neon):**  
These are external services not on GCP. Using them would require network egress, separate billing accounts, and would lose the Firebase IAM integration that makes Security Rules work. Firestore's free tier (50K reads/day, 20K writes/day, 1 GiB storage) is more than sufficient for personal finance volumes.

**Firestore limitations acknowledged:**
- No JOINs — journal entry legs are stored as an embedded array in the parent document
- Aggregations require in-memory computation or pre-computed report documents
- Composite queries require index declarations in `firestore.indexes.json`

These limitations are manageable at household data volumes.

## Consequences

- Report generation happens in Cloud Functions, not via SQL queries
- Amounts are stored as integers (cents) since Firestore has no `DECIMAL` type
- Complex cross-account queries (e.g., trial balance) aggregate in-memory after fetching all entries for the period
