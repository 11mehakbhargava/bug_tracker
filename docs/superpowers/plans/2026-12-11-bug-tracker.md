# NovaTrack Bug Tracker Implementation Plan (Separate Frontend & Backend)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the standalone NovaTrack Bug Tracker prototype with **completely independent** `server/` (Node.js + Express + SQLite) and `client/` (React + Vite) applications that install, run, and test via separate terminal commands.

**Architecture:** Two standalone packages (`server/` on `http://localhost:3001` and `client/` on `http://localhost:5173`) with no combined root launcher. Express enables CORS for the Vite dev origin (allowing `Content-Type` and `X-User-Role`) and stores data in `server/data/novatrack.db` via Node 22's built-in `node:sqlite`, while React calls the backend API directly (defaulting to `http://localhost:3001`, overridable with `VITE_API_BASE_URL`).

**Tech Stack:** React 19 + Vite (`client/`), Node.js 22 + Express + `cors` + `node:sqlite` (`server/`), `node:test` for tests, Git.

**Spec:** [docs/superpowers/specs/2026-12-11-bug-tracker-design.md](../specs/2026-12-11-bug-tracker-design.md)

## Separate Run Commands

- **Terminal 1 (Backend API — port 3001):**
  ```bash
  cd server
  npm install
  npm run dev      # or: npm start
  ```
- **Terminal 2 (Frontend UI — port 5173):**
  ```bash
  cd client
  npm install
  npm run dev
  ```
- **Running Tests Independently:**
  - Backend: `cd server && npm test`
  - Frontend: `cd client && npm test`

## Global Constraints

- Tech stack must be React (Vite) + Node.js (Express) + SQLite.
- Frontend and backend must run as two separate processes with separate commands (no combined root dev script or static UI serving from Express).
- Zero real credentials, passwords, or real personal data (fictional display names and synthetic records only).
- `title`: string, trimmed, required, 3–120 characters.
- `description`: string, trimmed, required, 5–1000 characters.
- `reporterName`: string, trimmed, required, 2–50 characters.
- `severity`: enum `"Low" | "Medium" | "High" | "Critical"`.
- `status`: enum `"Open" | "In Progress" | "Resolved" | "Closed"` (always `"Open"` on creation).
- `reviewNote`: string, trimmed, required when submitting a review request, 3–300 characters (`reviewNoteBy` 2–50 characters).
- `X-User-Role` header: `"reporter"` or `"admin"`; `PATCH /api/bugs/:id` requires `"admin"` (`403 Forbidden` otherwise).
- SQLite seeds 6 fictional bugs only when the `bugs` table is empty so restarts/reloads preserve user changes.

## Review Focus

- **Whitespace-only inputs** (`"   "`) for `title`, `description`, `reporterName`, or `reviewNote` — must be trimmed and rejected (`400`) on both frontend and backend rather than saved as blank text. (Pinned in Task 3 & Task 5)
- **Missing or unrecognized `X-User-Role` header** (omitted, `"guest"`, `"ADMIN"`) on `PATCH /api/bugs/:id` — must fail closed with `403 Forbidden`, and CORS preflight (`OPTIONS`) must allow `X-User-Role`. (Pinned in Task 3 & Task 4)
- **Invalid or nonexistent bug ID** (`abc`, `0`, `999999`) on `PATCH /api/bugs/:id` or `POST /api/bugs/:id/review-note` — must return clean `400` or `404` JSON without crashing. (Pinned in Task 4)
- **Database reopen / restart persistence** — closing and reopening the SQLite file after creating/updating bugs must preserve user mutations and must NOT duplicate or reset seeded records. (Pinned in Task 2 & Task 4)
- **Client attempts to set `status` on creation or send empty `PATCH` body** — `POST /api/bugs` ignores/forces initial `status: "Open"`, and empty `PATCH /api/bugs/:id` returns `400 Bad Request`. (Pinned in Task 3 & Task 4)

---

### Task 1: Independent `server/` & `client/` Scaffolding

**Files:**
- Modify: `.gitignore`
- Create: `server/package.json`
- Create: `client/package.json`
- Create: `client/vite.config.js`
- Create: `client/index.html`

**Interfaces:**
- Produces: Independent `server/` (`npm run dev`, `npm start`, `npm test`) and `client/` (`npm run dev`, `npm run build`, `npm test`) packages.

- [ ] **Step 1: Create `server/package.json` and install `express` and `cors` inside `server/`**
- [ ] **Step 2: Create `client/package.json`, `client/vite.config.js`, `client/index.html` and install `react`, `react-dom`, `vite`, `@vitejs/plugin-react` inside `client/`**
- [ ] **Step 3: Verify both packages install cleanly with no circular root dependencies**
- [ ] **Step 4: Commit scaffold on a feature branch**

---

### Task 2: SQLite Persistence Layer & Seed Data (`server/src/db.js`)

**Files:**
- Create: `server/src/db.js`
- Test: `server/tests/db.test.js`

**Interfaces:**
- Consumes: Node 22 `node:sqlite` (`DatabaseSync`).
- Produces: `createDb(dbPath)`, `listBugs(db, filters)`, `getBugById(db, id)`, `createBug(db, input)`, `updateBug(db, id, patch)`, `setReviewNote(db, id, noteInput)`, `getSummaryStats(db)`.

- [ ] **Step 1: Write failing tests in `server/tests/db.test.js` (initial 6 seeds, reopen persistence without duplicate seeds, filtering/unmatched empty array, review notes & clearing, summary counts)**
- [ ] **Step 2: Run `cd server && npm test` and verify FAIL**
- [ ] **Step 3: Implement `server/src/db.js`**
- [ ] **Step 4: Run `cd server && npm test` and verify PASS (5/5)**
- [ ] **Step 5: Commit**

---

### Task 3: Server Validation & Strict Role Policy (`server/src/validation.js`)

**Files:**
- Create: `server/src/validation.js`
- Test: `server/tests/validation.test.js`

**Interfaces:**
- Produces: `SEVERITIES`, `STATUSES`, `ROLES`, `parseRole`, `validateCreateBug`, `validateUpdateBug`, `validateReviewNote`.

- [ ] **Step 1: Write failing tests in `server/tests/validation.test.js` (enums, strict `parseRole`, whitespace trimming/rejection, bounds, client-supplied `status` ignored, empty PATCH rejected, review note validation)**
- [ ] **Step 2: Run `cd server && npm test` and verify FAIL**
- [ ] **Step 3: Implement `server/src/validation.js` using a shared `validateTrimmedString` helper**
- [ ] **Step 4: Run `cd server && npm test` and verify PASS**
- [ ] **Step 5: Commit**

---

### Task 4: Express REST API with CORS & Integration Tests (`server/src/app.js`, `server/src/index.js`)

**Files:**
- Create: `server/src/app.js`
- Create: `server/src/index.js`
- Test: `server/tests/api.test.js`

**Interfaces:**
- Consumes: `server/src/db.js`, `server/src/validation.js`, `cors`
- Produces: `createApp(db)` serving `/api/health`, `/api/bugs`, `/api/bugs/:id`, `/api/bugs/:id/review-note` on port `3001` with CORS configured for `http://localhost:5173` (allowing `X-User-Role` header).

- [ ] **Step 1: Write failing HTTP integration tests in `server/tests/api.test.js` (seeded GET & filters, POST 201/400, PATCH 403/400/404/200 + DB reopen persistence, CORS preflight allowing `X-User-Role`, review-note 200/400 & admin clear)**
- [ ] **Step 2: Run `cd server && npm test` and verify FAIL**
- [ ] **Step 3: Implement `server/src/app.js` and `server/src/index.js`**
- [ ] **Step 4: Run `cd server && npm test` and verify PASS**
- [ ] **Step 5: Commit**

---

### Task 5: React Frontend Dashboard, Validation & Role UX (`client/`)

**Files:**
- Create: `client/src/constants.js`, `client/src/validation.js`, `client/src/api.js`, `client/src/styles.css`
- Create: `client/src/components/HeaderBar.jsx`, `ReportBugForm.jsx`, `BugFilters.jsx`, `BugCard.jsx`, `BugList.jsx`
- Create: `client/src/App.jsx`, `client/src/main.jsx`
- Test: `client/tests/validation.test.js`, `client/tests/api.test.js`

**Interfaces:**
- Consumes: `http://localhost:3001/api/bugs*` (via `VITE_API_BASE_URL` or default `http://localhost:3001`), sending `X-User-Role` header.
- Produces: Standalone React dashboard with role toggle (`Reporter` vs `Developer / Admin`), summary cards, validated bug form, filters, empty state, inline admin controls, Reporter review-note requests, and `AbortController` request cancellation.

- [ ] **Step 1: Write failing client validation & API `AbortSignal` tests (`client/tests/validation.test.js`, `client/tests/api.test.js`)**
- [ ] **Step 2: Run `cd client && npm test` and verify FAIL**
- [ ] **Step 3: Implement `constants.js`, `validation.js`, `api.js` (with `API_BASE_URL`)**
- [ ] **Step 4: Run `cd client && npm test` and verify PASS**
- [ ] **Step 5: Build UI components (`HeaderBar`, `ReportBugForm`, `BugFilters`, `BugCard`, `BugList`, `App`, `styles.css`)**
- [ ] **Step 6: Verify `cd client && npm run build` and `cd client && npm test`**
- [ ] **Step 7: Commit**

---

### Task 6: Implementation Notes, Presentation Deck & End-to-End Verification

**Files:**
- Create: `README.md`, `docs/implementation-notes.md`
- Create: `NovaTrack-Bug-Tracker.pptx`

- [ ] **Step 1: Document independent two-terminal setup (`cd server && npm run dev` and `cd client && npm run dev`), architecture, and validation/role rules in `README.md` & `docs/implementation-notes.md`**
- [ ] **Step 2: Generate `NovaTrack-Bug-Tracker.pptx` submission deck**
- [ ] **Step 3: Run both servers in separate terminals, verify full UI-to-SQLite workflow, invalid input rejection, `403` role enforcement, Reporter review note -> Admin clear, empty state, and reload persistence**
- [ ] **Step 4: Run `cd server && npm test` and `cd client && npm test` and commit deliverables**
