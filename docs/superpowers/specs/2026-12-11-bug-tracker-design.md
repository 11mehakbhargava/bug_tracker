# NovaTrack Bug Tracker — Design Specification

**Date:** 2026-12-11  
**Assignment:** ASSESSMENT FS-011 | Fullstack Development (`bug tracker.png`)  
**Deadline:** 13 December 2026, 11:59 PM (IST)

---

## 1. Intent & Why

Build a clean, standalone fullstack Bug Tracker prototype for a simulated fictional client environment (*NovaTrack*, our default call). The prototype demonstrates an end-to-end workflow from UI to persistent storage where users can report bugs, update bug severity and status, enforce validation on both frontend and backend, and restrict privileged updates by simulated role — without any real credentials, personal data, or external integrations.

## 2. Goals

1. **Core Bug Workflow (UI → API → SQLite):**
   - Report new bugs with `Title`, `Description`, `Severity`, and `Reporter Name`.
   - Update `Severity` (`Low`, `Medium`, `High`, `Critical`) and `Status` (`Open`, `In Progress`, `Resolved`, `Closed`) directly from the bug list.
   - Persist all seeded records, newly reported bugs, status/severity changes, and reporter notes in SQLite across browser reloads.
2. **Simulated Role-Based Access Control (No Real Auth):**
   - Header role switcher between **Reporter** and **Developer / Admin**.
   - **Reporter:** Can report new bugs, view/filter/search bugs, and submit a **Review Request / Note for Admin** on any bug. Cannot directly modify bug `Severity` or `Status` (controls are disabled in UI; direct `PATCH` API calls without admin role are rejected with `403 Forbidden`).
   - **Developer / Admin:** Can report bugs, view/filter/search bugs, directly update any bug's `Severity` and `Status`, view Reporter notes/requests clearly badged on each bug, and dismiss/resolve pending notes.
3. **Both-Side Input Validation:**
   - Reject empty/whitespace-only values, out-of-range lengths, invalid `Severity`/`Status` enum values, and unauthorized role updates on both React frontend and Express backend (`400 Bad Request` / `403 Forbidden`).
4. **Usable Single-Screen UI & Empty States:**
   - Summary bar showing counts (`Total`, `Open`, `In Progress`, `Resolved`, `Critical`).
   - Filters by `Status`, `Severity`, and text search, plus a clean **Empty State** with a "Clear filters" action when no records match (or when empty).
5. **Submission Readiness:**
   - GitHub-ready repository with clean commit history.
   - Implementation notes (`README.md` / `docs/implementation-notes.md`) covering approach, tools, and key features.
   - PowerPoint presentation (`.pptx`) summarizing the architecture, workflow, validation, role access, and demo steps.

## 3. Non-Goals & Anti-Goals

- **Non-goals:** Real user registration/login, passwords, JWT/OAuth, real personal data (emails, phone numbers), external ticketing integrations, file attachments, real-time multi-user sockets, or bug deletion workflows.
- **Anti-goals:**
  - Storing real credentials or PII anywhere in code, seeds, or UI.
  - Relying solely on client-side state or disabling UI buttons without server-side role/input enforcement.
  - Leaving the dashboard blank on first launch (must seed 5–6 realistic fictional bugs when the database is empty).

## 4. Constraints & Validation Rules

- **Tech Stack (User-decided):** React (Vite) frontend + Node.js (Express) backend + SQLite persistence.
- **Field & Validation Contract:**
  - `title`: string, trimmed, required, 3–120 characters.
  - `description`: string, trimmed, required, 5–1000 characters.
  - `reporterName`: string, trimmed, required, 2–50 characters (fictional name, e.g., `"Aarav (QA)"`).
  - `severity`: enum `"Low" | "Medium" | "High" | "Critical"`.
  - `status`: enum `"Open" | "In Progress" | "Resolved" | "Closed"` (defaults to `"Open"` on creation).
  - `reviewNote` (Reporter request to Admin): string, trimmed, required when submitting a review request, 3–300 characters. Optional `reviewNoteRequestedBy` / timestamp stored alongside or updated cleanly.
- **Role Enforcement Contract:**
  - Frontend sends the selected simulated role via an explicit header (e.g., `X-User-Role: reporter` or `X-User-Role: admin`).
  - Backend requires `X-User-Role: admin` for `PATCH /api/bugs/:id` (updating severity, status, or clearing a review note). Any missing/other role returns `403 Forbidden` with a clear JSON error message.
  - `POST /api/bugs` (create bug) and `POST /api/bugs/:id/review-note` (submit Reporter note for Admin) are allowed for both `reporter` and `admin`.
- **Persistence:**
  - Initial startup initializes the SQLite schema if missing and seeds 5–6 fictional bugs (only when the bugs table is empty so restarts/reloads never overwrite user changes).

## 5. Architecture & Key Decisions

- **Decisions Made with User:**
  - Stack: React (Vite) + Node.js (Express) + SQLite.
  - Single-screen dashboard with summary stats, report form, filterable bug list, inline severity/status dropdowns, and empty state.
  - Simulated `Reporter` vs `Developer / Admin` role switcher (no passwords).
  - Reporter cannot directly change severity/status (`403` on API), but can send a review request/note to Admin on any bug.
- **Defaults Chosen (Our Calls — Confirmable by User):**
  - Fictional client/app name: **NovaTrack** (simulated web app team bug tracker).
  - One active/latest `reviewNote` per bug (displayed as a highlighted "Reporter Request" badge with timestamp and author/role label; Admin can resolve/clear it when updating the bug or via an explicit "Clear Note" action).
  - Separate `client/` (Vite React on port `5173`) and `server/` (Express + SQLite on port `3001`) directories that install, run, and test independently via their own separate terminal commands (with CORS configured on Express).
  - Include setup + implementation notes and a `.pptx` deck in the repo for complete submission readiness.

## 6. Left to the Builder

- Exact SQLite driver choice (`node:sqlite` built into Node 22 vs `better-sqlite3`, prioritizing zero native-build friction on Windows).
- Exact Express router/middleware organization, CSS design tokens/styling, and concrete fictional seed records.
- Automated test setup (`node --test` or `vitest` + HTTP integration tests against a temporary/test SQLite DB) covering happy paths, `400` validation rejections, `403` role blocks, and reload persistence.
- Implementation notes formatting and `.pptx` generation method.
