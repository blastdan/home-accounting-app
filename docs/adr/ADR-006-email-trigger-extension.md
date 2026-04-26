# ADR-006: Use Firebase "Trigger Email" extension with Mailgun for email notifications

**Status:** Accepted  
**Date:** 2026-04-26

## Context

The GAS application uses `GAS MailApp` to send weekly bill digests, overdue alerts, and month-end reminders. This must be replaced with an email solution compatible with the Firebase stack.

Options considered:
1. **Firebase "Trigger Email from Firestore" extension** — Firebase-native; SMTP-provider-agnostic
2. **Resend** — modern transactional email service with a Node.js SDK
3. **SendGrid** — established transactional email; free tier 100/day
4. **Nodemailer directly in Cloud Functions** — full control, no extension

## Decision

Use the **Firebase "Trigger Email from Firestore" extension** configured with the user's **existing Mailgun SMTP credentials**.

## Rationale

- The extension is a Firebase first-party extension (Apache-2.0), maintained by Google/Firebase
- It is SMTP-provider-agnostic — Mailgun's SMTP endpoint (`smtp.mailgun.org`) works directly
- The user already has a Mailgun account configured for another project — zero new account setup
- The trigger pattern (`write document to /mail/` → email sent) is idiomatic Firebase: no SDK calls, no Cloud Functions code, just a Firestore write
- Mailgun free tier: 1,000 emails/month — far exceeds ~20–50 emails/month for bill notifications
- Supports Handlebars templates stored in Firestore for reusable email layouts

**vs. Resend/SendGrid directly:**  
Would require calling an HTTP API from a Cloud Function. The extension eliminates that boilerplate; any Cloud Function (or even client-side code via Admin SDK) can send email with a single Firestore write.

## Consequences

- Requires Firebase Blaze plan (extensions require Blaze, but no charges at this volume)
- SMTP credentials are stored in Firebase Secret Manager, injected at extension configuration time
- Email templates use Handlebars syntax; templates stored in `emailTemplates/` Firestore collection
- Documents written to `/mail/` are auto-deleted via Firestore TTL policy after 7 days
