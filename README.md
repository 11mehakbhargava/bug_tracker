# NovaTrack Bug Tracker

Standalone fullstack Bug Tracker prototype built for **ASSESSMENT FS-011** using **React (Vite)**, **Node.js (Express + CORS)**, and **SQLite** (`node:sqlite`), with completely independent `server/` and `client/` processes.

> **Simulated Environment:** Uses fictional team names and synthetic bug records only — zero real credentials, passwords, or personal data.

## Live Deployment

- **Live Web App (Vercel, No Login Required):** https://bug-tracker-chi-gules.vercel.app
- **Backend API (Render):** https://bug-tracker-lvfv.onrender.com/api/health
- **GitHub Repository:** https://github.com/11mehakbhargava/bug_tracker

## Key Features

- **Report Bugs (`POST /api/bugs`):** Submit `Title`, `Description`, `Severity` (`Low`, `Medium`, `High`, `Critical`), and fictional `Reporter Name` with initial status enforced to `Open`.
- **Update Severity & Status (`PATCH /api/bugs/:id`):** Inline dropdown updates persisted immediately to SQLite (`server/data/novatrack.db`) across browser refreshes and server restarts.
- **Simulated Role Access Control (`X-User-Role`):**
  - **Reporter (QA):** Can report bugs, search/filter bugs, and send a **Review Request / Note for Admin** (`POST /api/bugs/:id/review-note`). Severity & Status dropdowns are locked in the UI, and direct `PATCH` API calls are rejected with `403 Forbidden`.
  - **Developer / Admin:** Can report bugs, update Severity & Status, resolve bugs with a **Resolution Note** (`status: "Resolved"` + fix summary), view Reporter notes, and mark notes addressed (`clearReviewNote: true`).
- **Both-Side Validation:** React form validation + Express API validation reject whitespace-only strings, out-of-range lengths, invalid enums, and bad IDs (`400 Bad Request`).
- **Filter & Empty State:** Filter by `Status`, `Severity`, and text search, with a clear empty state and **Clear filters** action.

## Project Structure

```text
bug tracker/
├── server/                         # Independent Backend (Express + SQLite, port 3001)
│   ├── src/
│   │   ├── db.js                   # SQLite schema, startup seed (6 bugs), CRUD queries
│   │   ├── validation.js           # Server-side validation & strict parseRole
│   │   ├── app.js                  # Express REST API, CORS, & role middleware
│   │   └── index.js                # HTTP server entrypoint (port 3001)
│   └── tests/                      # db, validation, and HTTP API integration tests
├── client/                         # Independent Frontend (React + Vite, port 5173)
│   ├── src/
│   │   ├── components/             # HeaderBar, ReportBugForm, BugFilters, BugList, BugCard
│   │   ├── api.js                  # Fetch client calling http://localhost:3001 + AbortSignal
│   │   ├── constants.js            # Severities, statuses, simulated role metadata
│   │   ├── validation.js           # Client-side field & review note validation
│   │   └── styles.css              # Responsive dashboard styles
│   └── tests/                      # validation and API client tests
├── docs/
│   ├── implementation-notes.md     # Detailed approach, tools, and architecture notes
│   └── superpowers/                # Design specification and implementation plan
├── NovaTrack-Implementation-Plan.pdf
└── NovaTrack-Bug-Tracker.pptx      # Submission presentation deck
```

## Setup & Run (Two Separate Terminals)

**Prerequisites:** Node.js v22+ (uses built-in `node:sqlite`) and npm.

### Terminal 1 — Start Backend (`server/` on port `3001`)

```bash
cd server
npm install
npm run dev      # or: npm start
```

### Terminal 2 — Start Frontend (`client/` on port `5173`)

```bash
cd client
npm install
npm run dev
```

Open `http://localhost:5173` in your browser. *(Optional env vars: `PORT` and `CORS_ORIGIN` on the server; `VITE_API_BASE_URL` on the client.)*

## Running Tests Independently

- **Backend tests (`21` tests):**
  ```bash
  cd server
  npm test
  ```
- **Frontend tests & production build (`5` tests + Vite build):**
  ```bash
  cd client
  npm test
  npm run build
  ```
