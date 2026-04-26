# Spec 08: Notifications

## Overview

The notification system keeps the household informed about upcoming and overdue bills, weekly spending summaries, and month-end reminders. Notifications are sent via email (Mailgun through Firebase "Trigger Email" extension) and optionally via browser push (Firebase Cloud Messaging).

---

## Email Notifications

### Delivery Mechanism

All email is triggered by writing a document to the `/mail/{docId}` Firestore collection. The Firebase "Trigger Email from Firestore" extension picks up new documents and delivers them via Mailgun SMTP.

Cloud Functions write to `/mail/`. The app client never writes to `/mail/` directly.

### Email Templates

Templates use **Handlebars syntax** and are stored in Firestore at `/emailTemplates/{templateId}`:

| Template ID | Subject | Trigger |
|---|---|---|
| `billDueSoon` | "Bill Due Soon: {billName}" | Daily check finds `DUE_SOON` occurrence |
| `billOverdue` | "Overdue Bill: {billName}" | Daily check finds `OVERDUE` occurrence |
| `weeklyDigest` | "Weekly Bill Summary" | Monday 08:00 |
| `monthEndReminder` | "Month-End Close Reminder" | 1st of month 08:00 |
| `reconciliationComplete` | "Reconciliation Complete" | After manual reconcile |

### Email Content

**Bill Due Soon:**
```
Bill: {name}
Due Date: {dueDate}
Amount: ${amount}
Payment Account: {paymentAccount}
[View in App]
```

**Weekly Digest:**
```
Upcoming Bills — Next 14 Days:
  {list of upcoming bills with dates and amounts}

Overdue Bills:
  {list of overdue bills (if any)}

This Week's Summary:
  Income: ${weeklyIncome}
  Expenses: ${weeklyExpenses}
  Net: ${net}
```

---

## Notification Cloud Functions

### `billNotifier` — Daily (08:00 local time)

Cloud Scheduler trigger: `0 8 * * *` (daily at 08:00)

Logic:
1. Query `billOccurrences` where `status === "Upcoming"` and `dueDate <= today + warningDays`
   - Transition these to `DUE_SOON` status
   - For each: write to `/mail/` with template `billDueSoon`
   - For each: send FCM push if user has a registered token
2. Query `billOccurrences` where `status === "Due Soon"` or `status === "Upcoming"` and `dueDate < today`
   - Transition these to `OVERDUE` status
   - For each: write to `/mail/` with template `billOverdue`
3. Log: total transitions, emails sent, FCM sent, errors

**Idempotency:** Before sending a notification, check if a `billDueSoon` or `billOverdue` email was already sent for this occurrence ID in the last 24 hours (tracked via a `notificationsSent` sub-document on the occurrence). Do not re-send.

### `weeklyDigest` — Monday 08:00

Cloud Scheduler trigger: `0 8 * * 1` (Monday at 08:00)

Logic:
1. Query `billOccurrences` where `dueDate >= today AND dueDate <= today + 14 days`
2. Query `billOccurrences` where `status === "Overdue"`
3. Query `journalEntries` for the past 7 days; compute income and expense totals
4. Write digest email to `/mail/` with template `weeklyDigest`

### `monthEndReminder` — 1st of Month 08:00

Cloud Scheduler trigger: `0 8 1 * *`

Logic:
1. Check if month-end close for the previous month has been completed (query `reports/{type}-{YYYY-MM}` where `status === "ready"`)
2. If not completed: write reminder email to `/mail/` with template `monthEndReminder`

---

## Firebase Cloud Messaging (Push Notifications)

### Setup

1. When the user first loads the app and grants notification permission, the app:
   - Calls `firebase.messaging().getToken()` to get the FCM registration token
   - Saves the token to `users/{userId}/fcmTokens/{tokenId}` in Firestore
2. Cloud Functions read the token from Firestore when sending push notifications

### Push Payload

```typescript
{
  notification: {
    title: "Bill Due: {billName}",
    body: "Due {dueDate} — ${amount}"
  },
  data: {
    url: "/bills/{scheduleId}",        // deep link into the app
    occurrenceId: string,
    type: "bill_due_soon" | "bill_overdue"
  }
}
```

### Token Management

- FCM tokens expire; the app refreshes the token via `onTokenRefresh` callback
- Old tokens are cleaned up by the `billNotifier` function: if FCM returns a `messaging/registration-token-not-registered` error for a token, it is deleted from Firestore

---

## Notification Preferences

Stored in `users/{userId}/preferences/notifications`:

```typescript
{
  emailEnabled: boolean,              // default true
  pushEnabled: boolean,               // default true; requires browser permission
  emailAddress: string,               // populated from Firebase Auth user email
  billDueSoonEnabled: boolean,        // default true
  overdueEnabled: boolean,            // default true
  weeklyDigestEnabled: boolean,       // default true
  monthEndReminderEnabled: boolean,   // default true
}
```

A "Notification Settings" page under app settings lets the user toggle each preference. Cloud Functions check preferences before sending.

---

## Recipient Address

The email recipient is always the authenticated user's email address from Firebase Auth (`user.email`). There is no multi-recipient configuration in the current version.
