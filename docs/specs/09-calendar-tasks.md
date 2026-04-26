# Spec 09: Google Calendar & Tasks Integration

## Overview

Bill due dates are automatically synchronized to Google Calendar and Google Tasks. This provides visibility into upcoming financial obligations alongside regular calendar events.

---

## Authentication

The integration uses a **GCP Service Account** with Google Calendar and Tasks API access. This avoids requiring the user to re-authorize OAuth scopes within the app.

### Setup (one-time)

1. Create a GCP Service Account in the Firebase project's GCP project
2. Download the JSON key file
3. Store the JSON key in **Firebase Secret Manager** (secret name: `GOOGLE_SERVICE_ACCOUNT_KEY`)
4. Share the user's Google Calendar with the service account email address (service account email is the `client_email` field in the JSON key)
5. The service account has "Make changes to events" permission on the calendar

Cloud Functions load the credential from Secret Manager via:
```typescript
import { SecretManagerServiceClient } from '@google-cloud/secret-manager';
```

---

## `calendarSync` Cloud Function

**Trigger:** Firestore `onWrite` on `/users/{userId}/billOccurrences/{occurrenceId}`

**Logic:**

```
On create:
  if occurrence.status in ["Upcoming", "Due Soon", "Overdue", "Estimated"]:
    createCalendarEvent(occurrence)
    createTask(occurrence)
    save eventId and taskId back to occurrence document

On update:
  if status changed to "Paid" or "Skipped":
    deleteCalendarEvent(occurrence.calendarEventId)
    completeTask(occurrence.taskId)
  else if dueDate or amount changed:
    updateCalendarEvent(occurrence)
    updateTask(occurrence)

On delete:
  deleteCalendarEvent(occurrence.calendarEventId)
  deleteTask(occurrence.taskId)
```

**Error handling:** If the Calendar/Tasks API returns an error (e.g., the calendar is not shared with the service account), the error is logged to Cloud Logging and the function does not retry automatically. An `integrationError` field is set on the occurrence document to surface the error in the UI.

---

## Calendar Event Format

| Field | Value |
|---|---|
| Summary | `[Bill Due] {BillSchedule.name}` |
| Description | `Amount: ${amount}\nPayment Account: {paymentAccount}\nBill ID: {scheduleId}` |
| Start | `dueDate` (all-day event) |
| End | `dueDate` (all-day event — same as start for an all-day event) |
| Color | Yellow (`"banana"`) for Upcoming; Red (`"tomato"`) for Overdue |
| Extended Properties | `{ private: { occurrenceId, scheduleId, appSource: "home-accounting" } }` |

Events are all-day events (no specific time). The extended properties allow the function to find and update/delete events without storing the Calendar event ID explicitly (though the ID is also stored in `billOccurrence.calendarEventId`).

---

## Task Format

| Field | Value |
|---|---|
| Title | `Pay {BillSchedule.name} by {dueDate}` |
| Notes | `Amount: ${amount}\nFrom: {paymentAccount}` |
| Due | `dueDate` |
| Status | `needsAction` (completed when occurrence is marked Paid) |

Tasks are created in the user's **default task list** (the "My Tasks" list). The task ID is stored in `billOccurrence.taskId`.

---

## BillOccurrence Fields (Calendar Extension)

Two additional fields are added to `BillOccurrence` for the integration:

| Field | Type | Description |
|---|---|---|
| `calendarEventId` | string \| null | Google Calendar event ID |
| `taskId` | string \| null | Google Tasks task ID |
| `integrationError` | string \| null | Last error from Calendar/Tasks sync |

---

## UI Integration

### Bill Detail Page

A "Calendar & Tasks" section on the bill detail page shows:
- Calendar event link (opens the event in Google Calendar)
- Task link (opens the task in Google Tasks)
- Integration error message if `integrationError` is set
- "Re-sync" button that forces a Cloud Function run for this occurrence (writes a `calendarSyncRequests/{id}` document to trigger the function)

### Setup Page

A "Google Calendar Integration" card on the Settings page shows:
- Integration status: "Connected" or "Not configured"
- The service account email address (for sharing the calendar)
- Instructions for sharing the calendar with the service account
- "Test Connection" button that writes a test event and immediately deletes it

---

## Scope of Integration

Only **bill occurrences** are synced. Regular journal entries are **not** synced to the calendar. This keeps the calendar focused on forward-looking financial commitments, not historical records.
