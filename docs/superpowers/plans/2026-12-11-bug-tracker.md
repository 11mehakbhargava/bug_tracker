# NovaTrack Bug Tracker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the standalone fullstack NovaTrack Bug Tracker prototype (`client/` React + Vite frontend, `server/` Node.js + Express + SQLite backend) with both-side validation, simulated role restriction (`Reporter` vs `Developer / Admin`), Reporter-to-Admin review requests, reload persistence, implementation notes, and a `.pptx` presentation.

**Architecture:** A two-package workspace (`client/` and `server/`) orchestrated from a root `package.json`. Express exposes a REST JSON API backed by Node 22's built-in `node:sqlite` (`DatabaseSync`) with startup seeding on an empty database, strict `X-User-Role` access enforcement, and shared validation rules mirrored in the React frontend.

**Tech Stack:** React + Vite (`client/`), Node.js 22 + Express + `node:sqlite` (`server/`), `node:test` for tests, `pptxgenjs` (or `python-pptx`) for presentation generation, Git.

**Spec:** [docs/superpowers/specs/2026-12-11-bug-tracker-design.md](../specs/2026-12-11-bug-tracker-design.md)

## Global Constraints

- Tech stack must be React (Vite) + Node.js (Express) + SQLite.
- Zero real credentials, passwords, or real personal data (fictional display names and synthetic records only).
- `title`: string, trimmed, required, 3–120 characters.
- `description`: string, trimmed, required, 5–1000 characters.
- `reporterName`: string, trimmed, required, 2–50 characters.
- `severity`: enum `"Low" | "Medium" | "High" | "Critical"`.
- `status`: enum `"Open" | "In Progress" | "Resolved" | "Closed"` (always `"Open"` on creation).
- `reviewNote`: string, trimmed, required when submitting a review request, 3–300 characters.
- `X-User-Role` header: `"reporter"` or `"admin"`; `PATCH /api/bugs/:id` requires `"admin"` (`403 Forbidden` otherwise).
- SQLite seeds 6 fictional bugs only when the `bugs` table is empty so restarts/reloads preserve user changes.

## Review Focus

- **Whitespace-only inputs** (`"   "`) for `title`, `description`, `reporterName`, or `reviewNote` — must be trimmed and rejected (`400`) on both frontend and backend rather than saved as blank text. (Pinned in Task 3 & Task 5)
- **Missing or unrecognized `X-User-Role` header** (omitted, `"guest"`, `"ADMIN"`) on `PATCH /api/bugs/:id` — must fail closed with `403 Forbidden`. (Pinned in Task 3 & Task 4)
- **Invalid or nonexistent bug ID** (`abc`, `0`, `999999`) on `PATCH /api/bugs/:id` or `POST /api/bugs/:id/review-note` — must return clean `400` or `404` JSON without crashing. (Pinned in Task 4)
- **Database reopen / restart persistence** — closing and reopening the SQLite file after creating/updating bugs must preserve user mutations and must NOT duplicate or reset seeded records. (Pinned in Task 2 & Task 4)
- **Client attempts to set `status` on creation or send empty `PATCH` body** — `POST /api/bugs` ignores/forces initial `status: "Open"`, and empty `PATCH /api/bugs/:id` returns `400 Bad Request`. (Pinned in Task 3 & Task 4)

---

### Task 1: Workspace Scaffolding & Git Initialization

**Files:**
- Create: `.gitignore`
- Create: `package.json`
- Create: `scripts/dev.mjs`
- Create: `server/package.json`
- Create: `client/package.json`
- Create: `client/vite.config.js`
- Create: `client/index.html`

**Interfaces:**
- Produces: Root scripts `npm run dev`, `npm test`, `npm run build`; Vite dev proxy `/api` → `http://localhost:3001`.

- [ ] **Step 1: Initialize Git repository and create `.gitignore`**

Ignore `node_modules/`, `client/dist/`, `server/data/*.db`, `server/data/*.db-*`, `.superpowers/`, and `.env`.

- [ ] **Step 2: Create `server/package.json` and install `express`**

Configure `"type": "module"`, `"scripts": { "start": "node src/index.js", "dev": "node --watch src/index.js", "test": "node --test tests/*.test.js" }`, and install `express`.

- [ ] **Step 3: Create `client/package.json`, `client/vite.config.js`, and `client/index.html` and install `react`, `react-dom`, `vite`, `@vitejs/plugin-react`**

Configure `vite.config.js` with `server.proxy['/api'] = 'http://localhost:3001'` and scripts `dev`, `build`, `preview`, `test` (`node --test tests/*.test.js`).

- [ ] **Step 4: Create root `package.json` and `scripts/dev.mjs`**

`scripts/dev.mjs` spawns the server and client dev processes with inherited stdio and shuts down both cleanly on exit/SIGINT. Root `package.json` exposes `dev`, `build`, `test`, and `start`.

- [ ] **Step 5: Verify dependencies installed and commit scaffold**

Run: `node -e "import('express').then(() => console.log('ok'))"` inside `server/` and `npx vite --version` inside `client/`.
Commit: `git add .gitignore package.json scripts/dev.mjs server/package.json server/package-lock.json client/package.json client/package-lock.json client/vite.config.js client/index.html docs/ && git commit -m "chore: scaffold client and server workspace"`

---

### Task 2: SQLite Persistence Layer & Seed Data

**Files:**
- Create: `server/src/db.js`
- Test: `server/tests/db.test.js`

**Interfaces:**
- Consumes: Node 22 `node:sqlite` (`DatabaseSync`).
- Produces:
  - `createDb(dbPath: string): DatabaseSync` (creates schema & seeds 6 fictional bugs only if `COUNT(*) === 0`)
  - `listBugs(db, { status?, severity?, q? }): BugRecord[]`
  - `getBugById(db, id: number): BugRecord | null`
  - `createBug(db, { title, description, severity, reporterName }): BugRecord`
  - `updateBug(db, id: number, { severity?, status?, clearReviewNote? }): BugRecord | null`
  - `setReviewNote(db, id: number, { reviewNote, reviewNoteBy }): BugRecord | null`
  - `getSummaryStats(db): { total, open, inProgress, resolved, closed, critical }`

- [ ] **Step 1: Write failing tests in `server/tests/db.test.js`**

Write tests asserting:
1. `createDb(tempPath)` seeds 6 fictional bugs on initial creation.
2. Closing and reopening `createDb(tempPath)` preserves a newly created bug and updated status/severity without re-seeding duplicates.
3. `listBugs(db, { status, severity, q })` filters accurately and returns `[]` when unmatched.
4. `setReviewNote` stores `reviewNote`, `reviewNoteBy`, `reviewNoteAt`, and `updateBug(..., { clearReviewNote: true })` clears them.
5. `getSummaryStats(db)` returns accurate counts (`total`, `open`, `inProgress`, `resolved`, `closed`, `critical`).

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test tests/db.test.js` in `server/`
Expected: FAIL because `../src/db.js` does not exist.

- [ ] **Step 3: Implement `server/src/db.js`**

Ensure parent directory is created recursively for file-backed DBs, create the `bugs` table with `CREATE TABLE IF NOT EXISTS`, map snake_case columns to clean camelCase objects (`id`, `title`, `description`, `severity`, `status`, `reporterName`, `reviewNote`, `reviewNoteBy`, `reviewNoteAt`, `createdAt`, `updatedAt`), and seed 6 synthetic NovaTrack bugs (using fictional names like `Aarav (QA)`, `Meera (Support)`, `Kabir (Tester)`, `Riya (Product)`).

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test tests/db.test.js` in `server/`
Expected: PASS (all 5 test cases green).

- [ ] **Step 5: Commit**

```bash
git add server/src/db.js server/tests/db.test.js
git commit -m "feat(server): add SQLite store, schema, and seed data"
```

---

### Task 3: Input Validation & Role Policy

**Files:**
- Create: `server/src/validation.js`
- Test: `server/tests/validation.test.js`

**Interfaces:**
- Produces:
  - `SEVERITIES`, `STATUSES`, `ROLES`
  - `parseRole(headerValue: unknown): 'reporter' | 'admin' | null`
  - `validateCreateBug(payload: unknown): { ok: true, data: { title, description, severity, reporterName } } | { ok: false, errors: Record<string, string>, message: string }`
  - `validateUpdateBug(payload: unknown): { ok: true, data: { severity?, status?, clearReviewNote? } } | { ok: false, errors: Record<string, string>, message: string }`
  - `validateReviewNote(payload: unknown): { ok: true, data: { reviewNote, reviewNoteBy } } | { ok: false, errors: Record<string, string>, message: string }`

- [ ] **Step 1: Write failing tests in `server/tests/validation.test.js`**

Write tests asserting:
1. `validateCreateBug` trims valid inputs and rejects whitespace-only `"   "`, too-short/too-long `title` (<3 or >120), `description` (<5 or >1000), `reporterName` (<2 or >50), and invalid `severity`.
2. `validateCreateBug` does not accept/trust a supplied `status` field (output `data` never contains a custom `status`).
3. `validateUpdateBug` accepts valid `severity`, `status`, `clearReviewNote: true`, and rejects invalid enums or empty `{}` payload.
4. `validateReviewNote` trims `reviewNote` (3–300 chars) and `reviewNoteBy` (2–50 chars) and rejects blanks/out-of-bounds.
5. `parseRole` accepts exact `'reporter'` or `'admin'` and returns `null` for `undefined`, `''`, `'guest'`, `'ADMIN'`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test tests/validation.test.js` in `server/`
Expected: FAIL because `../src/validation.js` does not exist.

- [ ] **Step 3: Implement `server/src/validation.js`**

Use one shared `validateTrimmedString(value, label, min, max)` helper to avoid duplicating length/blank checks across fields.

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test tests/validation.test.js` in `server/`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add server/src/validation.js server/tests/validation.test.js
git commit -m "feat(server): add input validation and strict role parsing"
```

---

### Task 4: Express REST API & Integration Tests

**Files:**
- Create: `server/src/app.js`
- Create: `server/src/index.js`
- Test: `server/tests/api.test.js`

**Interfaces:**
- Consumes: `server/src/db.js`, `server/src/validation.js`
- Produces:
  - `createApp(db, options?): Express`
  - Endpoints: `GET /api/health`, `GET /api/bugs`, `POST /api/bugs`, `PATCH /api/bugs/:id`, `POST /api/bugs/:id/review-note`

- [ ] **Step 1: Write failing integration tests in `server/tests/api.test.js`**

Spin up `createApp(db)` on port `0` against a temp file DB and test with `fetch`:
1. `GET /api/bugs` returns 6 seeded bugs + accurate `stats`; filter query params (`?status=Open&severity=Critical&q=...`) work and return `bugs: []` when unmatched.
2. `POST /api/bugs` with valid payload as `reporter` returns `201` with `status: "Open"`; invalid/whitespace payload returns `400` with `errors` map.
3. `PATCH /api/bugs/:id` as `reporter` or missing/unknown `X-User-Role` returns `403 Forbidden`; as `admin` updates `severity` and `status` (`200`) and persists across a new `createDb(tempPath)` instance.
4. `PATCH /api/bugs/:id` with non-numeric ID (`abc`) returns `400`, unknown ID (`999999`) returns `404`, and empty body `{}` returns `400`.
5. `POST /api/bugs/:id/review-note` as `reporter` attaches a review note (`200`), rejects blank note (`400`), and `PATCH /api/bugs/:id` as `admin` with `{ clearReviewNote: true }` clears it (`200`).

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test tests/api.test.js` in `server/`
Expected: FAIL because `../src/app.js` does not exist.

- [ ] **Step 3: Implement `server/src/app.js` and `server/src/index.js`**

Implement Express JSON middleware, error-safe malformed-JSON handler (`400`), routes, strict `requireAdmin` middleware for `PATCH /api/bugs/:id`, and optional static serving of `client/dist` when it exists. `server/src/index.js` initializes DB at `server/data/novatrack.db` (or `process.env.DB_PATH`) and listens on `process.env.PORT || 3001`.

- [ ] **Step 4: Run all server tests**

Run: `npm test` in `server/`
Expected: PASS (all DB, validation, and API integration tests pass).

- [ ] **Step 5: Commit**

```bash
git add server/src/app.js server/src/index.js server/tests/api.test.js
git commit -m "feat(server): implement Express bug tracker API with role enforcement"
```

---

### Task 5: React Frontend Dashboard, Validation & Role UX

**Files:**
- Create: `client/src/constants.js`
- Create: `client/src/validation.js`
- Create: `client/src/api.js`
- Create: `client/src/styles.css`
- Create: `client/src/components/HeaderBar.jsx`
- Create: `client/src/components/ReportBugForm.jsx`
- Create: `client/src/components/BugFilters.jsx`
- Create: `client/src/components/BugCard.jsx`
- Create: `client/src/components/BugList.jsx`
- Create: `client/src/App.jsx`
- Create: `client/src/main.jsx`
- Test: `client/tests/validation.test.js`

**Interfaces:**
- Consumes: Backend API `/api/bugs`, `/api/bugs/:id`, `/api/bugs/:id/review-note`.
- Produces: Single-screen NovaTrack dashboard supporting bug creation, client+server validation, inline admin severity/status updates, reporter review-note requests, filters, empty states, and persistence across reload.

- [ ] **Step 1: Write failing client validation tests in `client/tests/validation.test.js`**

Test `validateBugForm` and `validateReviewNoteInput` for valid input, whitespace-only rejection, and length boundaries (`title` 3–120, `description` 5–1000, `reporterName` 2–50, `reviewNote` 3–300).

- [ ] **Step 2: Run client test to verify it fails**

Run: `node --test tests/validation.test.js` in `client/`
Expected: FAIL because `../src/validation.js` does not exist.

- [ ] **Step 3: Implement `client/src/constants.js`, `client/src/validation.js`, and `client/src/api.js`**

Ensure `api.js` always passes `X-User-Role` (`reporter` or `admin`) and surfaces server validation/permission error messages cleanly.

- [ ] **Step 4: Run client validation test to verify it passes**

Run: `node --test tests/validation.test.js` in `client/`
Expected: PASS.

- [ ] **Step 5: Implement UI components and `client/src/styles.css`**

- `HeaderBar`: NovaTrack brand, simulated Role Switcher (`Reporter` vs `Developer / Admin`) with a clear permission banner, and 5 summary cards (`Total`, `Open`, `In Progress`, `Resolved`, `Critical`).
- `ReportBugForm`: Controlled fields (`title`, `description`, `severity`, `reporterName`), instant inline red error feedback on invalid/blank fields, server error fallback, and clear confirmation on submit.
- `BugFilters`: Search box, `Status` dropdown, `Severity` dropdown, and `Clear filters` button.
- `BugCard` & `BugList`:
  - Shows bug title, description, reporter name, timestamps, severity & status badges.
  - When role is `admin`: active `Severity` & `Status` `<select>` dropdowns trigger `PATCH /api/bugs/:id`, plus a `"Mark Addressed"` button to clear any active Reporter review note.
  - When role is `reporter`: `Severity` & `Status` `<select>` controls are disabled with a clear lock label (`Admin only`), plus a `"Request Admin Review"` toggleable mini-form to submit a `reviewNote` (`POST /api/bugs/:id/review-note`).
  - Empty state: Friendly card when 0 bugs match active filters (with `"Clear filters"` CTA) or when no bugs exist.

- [ ] **Step 6: Verify production Vite build and run root test suite**

Run: `npm run build` and `npm test` at root.
Expected: Vite build succeeds cleanly (`client/dist/` created) and all client + server tests pass.

- [ ] **Step 7: Commit**

```bash
git add client/src client/tests
git commit -m "feat(client): build NovaTrack React dashboard with validation and role controls"
```

---

### Task 6: Implementation Notes, Presentation Deck & Live Verification

**Files:**
- Create: `README.md`
- Create: `docs/implementation-notes.md`
- Create: `scripts/generate-ppt.mjs` (or `.py` depending on available tool)
- Create: `NovaTrack-Bug-Tracker.pptx`

**Interfaces:**
- Consumes: Verified working app, test results, and spec/plan details.
- Produces: Submission-ready documentation and `.pptx` presentation.

- [ ] **Step 1: Write `README.md` and `docs/implementation-notes.md`**

Document setup steps (`npm install`, `npm run dev`, `npm test`), architecture diagram, SQLite schema, API endpoints, both-side validation rules, simulated role access (`403` protection + Reporter review notes), and verification checklist.

- [ ] **Step 2: Generate `NovaTrack-Bug-Tracker.pptx`**

Create a clean 7-slide presentation covering: Title & Assignment Scope, Problem & User Journey, Architecture & Tech Stack, Data Model & Persistence, Validation & Role Access Control (including Reporter Review Request flow), Live Workflow & Acceptance Checks, and Setup/Key Takeaways.

- [ ] **Step 3: Live end-to-end verification in real browser + API check**

Start the app, verify in a real browser:
1. Initial 6 seeded bugs and summary counts render.
2. Empty/short input in Report Bug form shows red validation errors and blocks submission.
3. Creating a valid bug as `Reporter` saves it and persists across page reload.
4. `Reporter` sees locked Severity/Status dropdowns and submits a Review Request Note; direct `PATCH` without `admin` header returns `403`.
5. Switching to `Developer / Admin` allows updating Severity & Status and clearing the Review Note; page reload preserves the updated state.
6. Filtering to a non-matching combination displays the Empty State and `"Clear filters"` restores the list.

- [ ] **Step 4: Run final `npm test` and `npm run build` and commit**

Run: `npm test` and `npm run build` at root.
Expected: All tests pass, clean build, clean `git status`.
Commit: `git add README.md docs/implementation-notes.md scripts/ NovaTrack-Bug-Tracker.pptx && git commit -m "docs: add implementation notes and submission presentation"`
