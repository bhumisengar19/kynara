# Kynara.ai — MongoDB Security & Credential Rotation Report

**Project Path:** `C:\Users\bhumi\OneDrive\Desktop\Kynara\QuickGPT`  
**Audit Date:** 2026-12-23  
**Atlas Rotation Confirmation Status:** **Pending User Confirmation** (manual Atlas rotation has not yet been confirmed)

---

## 1. Historical Exposure Findings

An inspection of the pre-cleanup mirror backup repository (`QuickGPT-backup.git`) confirmed:

- **Total historical commits containing `backend/.env`:** 8 commits (out of 12 commits touching `backend/.env`, with later commits removing it from tracking).
- **Commits containing a MongoDB Atlas SRV connection string (`mongodb+srv://`):** **7 commits**.
- **Commits containing a local MongoDB URI (`mongodb://127.0.0.1` / `localhost`):** **1 commit**.
- **Exposed credential categories:** `MONGO_URI` (Atlas cluster host, database username, and database password).
- **DNS check on the historical Atlas SRV hostname (`_mongodb._tcp.cluster0.31nld4v.mongodb.net`):** Returned `Non-existent domain` (`NXDOMAIN`) via `nslookup` against `8.8.8.8`. However, **a deleted or paused cluster does not automatically delete the MongoDB Atlas database user** in the Atlas project. If the database user still exists under **Security → Database Access**, those credentials remain valid for any current or future cluster in that project.

> No usernames, passwords, or connection strings are printed in this report.

---

## 2. Current MongoDB Configuration

Inspected files:
- `QuickGPT/backend/.env` (untracked, ignored)
- `QuickGPT/backend/.env.example` (tracked, placeholders only)
- `QuickGPT/backend/src/config/db.js`
- `QuickGPT/backend/src/index.js`

Findings:
- **Active `MONGO_URI` scheme:** `mongodb` (local MongoDB instance at `127.0.0.1:27017`).
- **Database name:** `kynara` (configured explicitly in `QuickGPT/backend/src/config/db.js` via `mongoose.connect(uri, { dbName: 'kynara' })`).
- **Atlas SRV fallback logic:** `db.js` sets public DNS servers (`["8.8.8.8", "1.1.1.1"]`) only when `uri?.startsWith("mongodb+srv://")`.
- **Initialization:** `QuickGPT/backend/src/index.js` loads `.env` via `dotenv.config()`, calls `connectDB()`, and starts the Express server on `PORT` (default `5005`).
- **`backend/.env.example`:** Verified to contain only safe placeholder/local development defaults (`MONGO_URI=mongodb://127.0.0.1:27017/kynara`).
- **Local configuration preserved:** No changes were made to `MONGO_URI` in `QuickGPT/backend/.env`.

---

## 3. Manual MongoDB Atlas Rotation Instructions

Because historical GitHub commits exposed Atlas credentials, complete the following manual steps in MongoDB Atlas even if the old cluster is no longer active:

1. Open [https://cloud.mongodb.com/](https://cloud.mongodb.com/) and sign in.
2. Select the Atlas project associated with Kynara.ai / `QuickGPT`.
3. In the left sidebar under **Security**, open **Database Access** (or **Database & Network Access → Database Access**).
4. Locate the database user whose credentials were previously used in `backend/.env`.
5. **Rotate or replace the user:**
   - **Recommended:** Click **Delete** on the exposed database user, then click **+ Add New Database User** with a new username and a newly generated strong random password (using **Autogenerate Secure Password**), granted only the minimum required role (e.g., `readWrite` on the `kynara` database).
   - **Alternative:** Click **Edit** → **Edit Password** → **Autogenerate Secure Password** → **Update User**.
6. In the left sidebar under **Security**, open **Network Access** and remove any overly permissive (`0.0.0.0/0`) or stale IP access rules unless intentionally required for cloud deployment.
7. **Local development:** Keep `MONGO_URI=mongodb://127.0.0.1:27017/kynara` in `QuickGPT/backend/.env` unless you explicitly decide to switch back to Atlas.
   - If you later switch to Atlas, update **only** the `MONGO_URI` variable in `QuickGPT/backend/.env` with the new `mongodb+srv://` URI (do not paste credentials into chat or commit `.env`).

---

## 4. Rotation Confirmation Status

| Credential Category | Status | Notes |
|---|---|---|
| `GEMINI_API_KEY` | Rotated (Confirmed by User) | Updated locally by user |
| `JWT_SECRET` | Rotated | Replaced with 48-byte random secret in local `backend/.env` |
| MongoDB Atlas Database User (`MONGO_URI`) | **Pending User Confirmation** | Local dev currently uses local MongoDB; manual Atlas user rotation still required |

---

## 5. Connectivity & Integration Test Results

Executed after the latest configuration state without printing secrets:

1. **Local MongoDB Connectivity Check (Mongoose):**
   - `MONGO_URI configured`: `true`
   - `URI scheme`: `mongodb`
   - `Connected dbName`: `kynara`
   - `readyState`: `1` (connected)
2. **Backend Automated Test Suite (`npm --prefix QuickGPT/backend test`):**
   - **Result:** Passed (`4` test files passed, `20` tests passed, duration `31.03s`).
   - Verified suites:
     - `tests/rag.test.js` (`4` tests)
     - `tests/tutor.test.js` (`7` tests — structured outputs, learner profile adaptation, evaluation, XP idempotency)
     - `tests/agent.learner.chat.test.js` (`4` tests — learner profile API, practice-event idempotency, weak topics, streak, chat persistence)
     - `tests/auth.security.test.js` (`5` tests — registration, strong password validation, duplicate email rejection, login, JWT + RBAC, password reset)

---

## 6. GitHub Cleanup Readiness

Verified on `C:\Users\bhumi\OneDrive\Desktop\Kynara\QuickGPT`:

- **Tracked `.env` files (`git -C QuickGPT ls-files` matching `\.env`):** Only `backend/.env.example` and `frontend/.env.example`.
- **`.gitignore` status (`git -C QuickGPT check-ignore -v backend/.env`):** `backend/.gitignore:3:.env	backend/.env` (properly ignored).
- **Local Git history (`git -C QuickGPT log --all --name-only -- "backend/.env"`):** `0` commits (removed from local history via `git-filter-repo`).
- **Local `QuickGPT/backend/.env` present:** `True` (preserved for local development; contains new `JWT_SECRET` and rotated `GEMINI_API_KEY`, neither committed to Git).
- **Remote `origin/main`:** Not yet force-pushed (awaiting explicit user approval).

---

## 7. Remaining Security Actions

1. **Confirm MongoDB Atlas rotation:** Complete Section 3 in MongoDB Atlas and confirm in chat.
2. **Rotate remaining historical credentials (if applicable):** Check whether ImageKit or SMTP credentials were used and rotate them if still active.
3. **Force-push cleaned history to GitHub:** Once all exposed credentials are rotated and you explicitly approve, run `git push --force-with-lease origin main` from `QuickGPT` to remove `backend/.env` from remote GitHub history.
