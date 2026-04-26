# ADR-001: Use Vite SPA with React Router v7 instead of Next.js

**Status:** Accepted  
**Date:** 2026-04-26

## Context

The application needs a React-based frontend framework. Next.js is the most common choice in the React ecosystem. However, the backend is Firebase (Firestore + Auth), which has a client SDK designed for long-lived browser connections.

## Decision

Use **Vite + React + React Router v7 in SPA Mode** (`ssr: false`).

## Rationale

Next.js SSR conflicts with Firebase's client SDK in several ways:
- Firestore `onSnapshot` real-time listeners cannot run on a server
- Firestore offline persistence (IndexedDB) is browser-only
- Firestore Security Rules run client-side; bypassed by the Admin SDK needed on the Next.js server
- Auth state must be passed between server and client, requiring session cookies or JWT plumbing

This app is a private, authenticated household tool — it has no public pages and no SEO requirements. SSR provides no meaningful benefit.

A Vite SPA with React Router v7 (SPA Mode) gives:
- Full Firebase client SDK compatibility (real-time, offline, Security Rules)
- File-based routing with `loader`/`action` patterns (from React Router v7)
- No server to operate or pay for
- Deployment as static files to Firebase Hosting (free CDN)

## Consequences

- No server-side rendering; initial paint is a blank HTML shell until JS loads (acceptable for authenticated-only app)
- No built-in API routes; all privileged operations go through Cloud Functions
- Firebase Hosting is the deployment target, not Firebase App Hosting (which is optimized for Next.js)
