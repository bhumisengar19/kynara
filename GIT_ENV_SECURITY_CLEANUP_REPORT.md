# Kynara.ai — Git `.env` Security Cleanup Report

---

## 1. Exposed File Names (Contents Omitted)
- **`backend/.env`** — Found tracked in Git (`git ls-files`) and present in **11 commits** on `main` (`256c328` on 2026-02-19 through `20c60cf` on 2026-12-22), pushed to `origin/main` (`https://github.com/bhumisengar19/kynara.git`).
- **`backend/.env.example`** and **`frontend/.env.example`** — Tracked intentionally; verified to contain only placeholder values (no real secrets).
- **Root Cause Found:** `QuickGPT/.gitignore` was encoded in **UTF-16LE (`0xFF 0xFE`)**, causing Git to silently ignore all rules in `.gitignore` (including `.env` and `node_modules/`).

---

## 2. Credential Categories Requiring Rotation
> **Critical:** Removing `.env` from Git tracking or rewriting Git history does **not** revoke already-exposed credentials. Rotate every credential below immediately:

- [ ] **Gemini API Key (`GEMINI_API_KEY`)** — Revoke the exposed key in Google AI Studio / Google Cloud Console and generate a new key.
- [ ] **MongoDB Credentials (`MONGO_URI`)** — Even though local dev currently uses `127.0.0.1:27017`, the historical `backend/.env` commits contain a MongoDB Atlas connection string with username/password. Delete or rotate that database user's password in MongoDB Atlas immediately.
- [ ] **JWT Secret (`JWT_SECRET`)** — Generate a new cryptographically random secret (e.g., `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`) and update local/production `.env` (existing user sessions will be invalidated).
- [ ] **ImageKit Keys (`IMAGEKIT_PUBLIC_KEY`, `IMAGEKIT_PRIVATE_KEY`)** — Currently `dummy` in local `.env`; verify no real ImageKit keys were ever committed in earlier history, and rotate if any were.
- [ ] **SMTP / Email Credentials (`SMTP_USER`, `SMTP_PASS`)** — Not present in current `backend/.env`; if ever added/committed, rotate immediately.

---

## 3. `.gitignore` Changes
- Rewrote `QuickGPT/.gitignore` from **UTF-16LE** to **UTF-8** (no BOM) and added `.env`, `.env.*`, `!.env.example`, `backend/.env`, `backend/.env.*`, `!backend/.env.example`, `frontend/.env`, `frontend/.env.*`, `!frontend/.env.example`.
- Created `QuickGPT/backend/.gitignore` (UTF-8) ignoring `node_modules/`, `uploads/`, `.env`, `.env.*`, `!.env.example`.
- Updated `QuickGPT/frontend/.gitignore` to include `.env.*` and `!.env.example`.

---

## 4. Git Tracking Cleanup Results
- Executed `git -C QuickGPT rm --cached backend/.env` — staged removal of `backend/.env` from Git's index while **preserving** the local `QuickGPT/backend/.env` file on disk (`Test-Path QuickGPT/backend/.env` → `True`).
- `git -C QuickGPT ls-files | Select-String "\.env"` now returns **only**:
  - `backend/.env.example`
  - `frontend/.env.example`
- `git -C QuickGPT check-ignore -v backend/.env backend/.env.local frontend/.env` confirms all three are now properly ignored.

---

## 5. Git History Cleanup Status (**Pending User Approval**)
- **Current Status:** **NOT YET REWRITTEN.** `backend/.env` still exists in 11 historical commits (`256c328`..`20c60cf`) on `main` and `origin/main`.
- **Tools Checked:** Neither `git-filter-repo` nor `gitleaks` is currently installed on this host.
- **Impact of History Rewriting:**
  - Rewrites all commit SHAs on `main`, requiring `git push --force-with-lease origin main`.
  - Collaborators with existing clones must re-clone or hard-reset (`git fetch origin && git reset --hard origin/main`).
  - Forks, old clones, GitHub PR refs, and GitHub caches may retain copies of the exposed commits—making credential rotation mandatory.
- **Safe Commands to Run After Approval:**
  ```bash
  # 1. Commit the .gitignore and index removal first
  git commit -m "security: untrack backend/.env and fix UTF-8 .gitignore"

  # 2. Install git-filter-repo (if not installed) and strip backend/.env from all history
  pip install git-filter-repo
  git filter-repo --invert-paths --path backend/.env --force

  # 3. Re-add remote (filter-repo removes origin for safety) and force-push after approval
  git remote add origin https://github.com/bhumisengar19/kynara.git
  git push --force-with-lease origin main
  ```

---

## 6. Verification Results
- `git ls-files` (`.env` filter): Only `backend/.env.example` and `frontend/.env.example` are tracked.
- `git check-ignore -v`: `backend/.env`, `backend/.env.local`, and `frontend/.env` are ignored.
- Local config preserved: `QuickGPT/backend/.env` remains intact on disk.
- History scan: `backend/.env` confirmed still present in 11 historical commits (`256c328`..`20c60cf`) until `git filter-repo` is approved and executed.
- Gitleaks scan: Not executed (`gitleaks` binary not installed on host).

---

## 7. Remaining Manual Actions
1. **Rotate all exposed credentials** (`GEMINI_API_KEY`, historical MongoDB Atlas user password, `JWT_SECRET`).
2. **Commit** the staged `.gitignore` fixes and `D backend/.env` index removal.
3. **Approve history rewriting** if you want `git filter-repo` + force-push executed on `origin/main` (and install `git-filter-repo` / `gitleaks` if you want automated secret scanning).
