# Start the project locally (Windows)

There is **one launcher**: `start-mentor-mentee.bat`. It's the same file in both branches, so use whichever folder you have.

## Quick start
1. Clone **either** branch. The launcher fetches the other one automatically:
   ```bash
   git clone -b vps-frontend-latest --single-branch https://github.com/devsudhanshu-bel/Mentor-Mentee.git frontend
   ```
2. Double-click **`start-mentor-mentee.bat`**.
3. Answer the one-time questions. Then type your **SSH key passphrase** in the window titled **"Mentor DB tunnel"** when it opens.
4. The browser opens **http://127.0.0.1:5173/login**. Keep the **tunnel**, **backend** and **frontend** windows open; close them to stop.

## What every run does
1. **Updates to the latest pushed code** for both branches, so teammates' changes appear without a manual `git pull`.
   - A repo with **uncommitted local edits is left untouched** and you see a message. Commit or stash your edits to get the latest.
2. **Reinstalls packages only if `package-lock.json` changed**, and **regenerates Prisma only if the database schema changed**. Otherwise startup is fast.
3. Opens the SSH tunnel to the dev database, unless one is already open.
4. Starts the **backend** (`:5000`), which reloads pulled changes by itself.
5. Builds the **latest frontend code exactly as it would be deployed** (`vite build`) and serves it (`vite preview`) on **http://127.0.0.1:5173**.

> **To see newly pushed frontend changes** while it's running: close the **"Mentor frontend"** window and double-click the launcher again. It pulls and rebuilds. The frontend is a finished build, so it doesn't update itself.

The first run also:
- installs **Git** and **Node.js LTS** with `winget` if they're missing (you may need to double-click again afterwards)
- clones the other branch next to this one:
  ```
  <your-folder>/
  ├── frontend/   (vps-frontend-latest)
  └── backend/    (vps-backend-latest)
  ```
- runs `npm ci` in both folders. If npmjs.org is blocked on your network, it retries via the npmmirror registry; package hashes are still checked against `package-lock.json`.
- creates `backend/.env`, `frontend/.env` and `backend/.env.tunnel`. All three are **git-ignored**. Secrets are generated randomly, and email, Redis and Cloudinary are left empty.

## Options (for developers)

| Command | Use |
|---|---|
| `start-mentor-mentee.bat --dev` | Editable source with **instant reload** while you code (`vite` dev server on http://localhost:5173) |
| `start-mentor-mentee.bat --snapshot` | The **frozen capture of the production site** (`live-release/`). It never changes when people push. Use it only to compare against production |
| `start-mentor-mentee.bat --no-pull` | Don't update to the latest pushed code |
| `start-mentor-mentee.bat --reinstall` | Force `npm ci` + Prisma generate |
| `start-mentor-mentee.bat --setup-only` | Install and configure without starting anything |
| `start-mentor-mentee.bat --no-browser` | Don't open the browser |

All modes use port 5173. To switch, close the **"Mentor frontend"** window first.

## Manual steps (one time, the launcher can't do these)

| # | What | Where to get it |
|---|---|---|
| 1 | **GitHub access** to `devsudhanshu-bel/Mentor-Mentee` | Repository owner (collaborator invite) |
| 2 | **SSH private key** for the dev server. Save it as `%USERPROFILE%\.ssh\mentor_dev_ed25519` (the default the launcher offers), plus its **passphrase** | Team lead, through a secure channel. Never by email or chat |
| 3 | **Dev server address** and **SSH username** | Team lead (the launcher asks the first time) |
| 4 | **Dev database username and password** (your own dev account on `mentor_mentee_dev`) | Team lead (the launcher asks the first time) |
| 5 | **App login** for testing: the shared password of the cloned dev accounts | Team lead. Don't write it in the repo |

When asked for the **key path**, enter the location of the key **file**, not the passphrase. The passphrase goes in the "Mentor DB tunnel" window.

## Rules
- The dev database is a **shared clone**. Everything you save is visible to other developers. Read `docs/MENTOR-FIXES-TESTING.md` before testing.
- **Never** put production credentials in `.env`, and never commit `.env*` files.

## Troubleshooting

| Problem | Fix |
|---|---|
| "A required tool was just installed…" | Close the window and double-click the `.bat` again |
| `winget` is not available | Install Git (https://git-scm.com) and Node.js 22+ LTS (https://nodejs.org) manually |
| "has local changes, so it was NOT updated" | Commit or stash your edits, then run again |
| "packages changed" / "schema changed. Close the … window" | Close the named window, then run the `.bat` again |
| The tunnel never connects | Check the passphrase, key path, server address and username. To re-enter them, delete `backend\.env.tunnel` and run again |
| "SSH key not found" | The key **file** isn't at that path. Delete `backend\.env.tunnel` and run again with the right path |
| Pages show errors after the laptop slept | The tunnel dropped. Close the tunnel window and run the `.bat` again |
| A 502 error right after an update | The backend was restarting. Wait a few seconds and retry |
| "Port 5000 is used by another program" | Stop whatever is using it (another backend or a Docker container), then run again |
| Wrong DB login | Delete `backend\.env`, then run again to re-enter it (new secrets are generated) |
