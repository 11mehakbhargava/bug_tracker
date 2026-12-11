# Implementation Notes — NovaTrack Bug Tracker (FS-011)

## 1. Approach

The application uses a clean two-tier architecture with two completely separate processes: the **React (Vite)** single-page dashboard (`client/` on `http://localhost:5173`) and the **Express + SQLite** REST API (`server/` on `http://localhost:3001`).

1. **Separate Process Communication & CORS (`server/src/app.js` & `client/src/api.js`):**
   - Express enables `cors` for `http://localhost:5173` (overridable via `CORS_ORIGIN`), explicitly allowing `Content-Type` and `X-User-Role` headers across `GET`, `POST`, `PATCH`, and `OPTIONS`.
   - `client/src/api.js` targets `VITE_API_BASE_URL` (default `http://localhost:3001`) and forwards `AbortSignal` so rapid search/filter typing cancels stale requests (`App.jsx`).
2. **Data Modeling & Persistence (`server/src/db.js`):**
   - Uses Node 22's built-in `node:sqlite` (`DatabaseSync`) so installation requires zero native C++ build tools.
   - Automatically initializes the `bugs` table (`CREATE TABLE IF NOT EXISTS`) on startup and seeds **6 fictional NovaTrack bugs** only when `COUNT(*) === 0`, ensuring restarts and reloads preserve user mutations without resetting data.
   - Escapes `LIKE` wildcards (`\`, `%`, `_`) in `listBugs` so literal text searches behave accurately.
3. **Both-Side Validation (`client/src/validation.js` & `server/src/validation.js`):**
   - `title`: trimmed string, 3–120 characters.
   - `description`: trimmed string, 5–1000 characters.
   - `reporterName`: trimmed string, 2–50 characters (fictional display names only).
   - `severity`: strict enum `Low | Medium | High | Critical`.
   - `status`: strict enum `Open | In Progress | Resolved | Closed` (server forces `Open` on creation regardless of client payload).
   - `reviewNote`: trimmed string, 3–300 characters (`reviewNoteBy` 2–50 characters).
   - `resolutionNote`: trimmed string, 3–500 characters when Admin resolves a bug (`status: 'Resolved'`).
   - Client validation shows instant inline field errors; server validation independently rejects bypassed requests with `400 Bad Request` and structured `errors` maps.
4. **Simulated Role Access Control (`server/src/app.js`):**
   - No real passwords or personal accounts are stored. The header role switcher sends `X-User-Role: reporter` or `X-User-Role: admin`.
   - `PATCH /api/bugs/:id` enforces `X-User-Role === 'admin'` via `requireRole(['admin'], ...)` and returns `403 Forbidden` for `reporter`, missing, or unrecognized roles.
   - Reporters retain full ability to report bugs and submit **Admin Review Requests** (`POST /api/bugs/:id/review-note`), which appear highlighted on the bug card until Admin addresses/clears them.

## 2. Tools & Libraries

- **Frontend (`client/`):** React 19, Vite 6, plain CSS (`client/src/styles.css`).
- **Backend (`server/`):** Node.js 22, Express 5, `cors`, `node:sqlite`.
- **Testing:** Built-in `node:test` and `node:assert/strict`.

## 3. API Endpoints

| Method | Path | Allowed Roles | Purpose |
|---|---|---|---|
| `GET` | `/api/health` | Public | Health check |
| `GET` | `/api/bugs` | Public | List bugs (`?status=&severity=&q=`) + summary counts |
| `POST` | `/api/bugs` | `reporter`, `admin` | Report a new bug (`201 Created`, `400` on invalid input, `403` on missing role) |
| `PATCH` | `/api/bugs/:id` | `admin` only | Update `severity`, `status`, or `clearReviewNote` (`403` if not admin) |
| `POST` | `/api/bugs/:id/review-note` | `reporter`, `admin` | Attach a Reporter review request/note for Admin (`200 OK`) |

## 4. Verification Summary

Verified via automated `node:test` suites and Vite production build:

- **Backend Suite (`cd server && npm test` — 21/21 passing):** Covers SQLite seeding, DB reopen persistence & schema migration, literal `LIKE` wildcard filtering, validation boundaries (including `resolutionNote`), CORS preflight & multi-origin normalization (`X-User-Role`), `400`/`403`/`404` enforcement, and review notes.
- **Frontend Suite (`cd client && npm test` — 5/5 passing):** Covers client form/review-note/resolution validation and `AbortSignal` forwarding to `http://localhost:3001`.
- **Frontend Build (`cd client && npm run build`):** Produces clean Vite production bundle.
- **Live Deployment Verified:** Frontend hosted on Vercel (`https://bug-tracker-chi-gules.vercel.app`) connected to Render API (`https://bug-tracker-lvfv.onrender.com`) with zero login gate.
