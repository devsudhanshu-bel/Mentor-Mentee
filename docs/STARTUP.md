# Start the project locally (Windows)

## Quick start
1. Clone **either** branch. The script fetches the other one automatically:
   ```bash
   git clone -b vps-frontend-latest --single-branch https://github.com/devsudhanshu-bel/Mentor-Mentee.git frontend
   ```
2. Double-click **`start-mentor-mentee.bat`** in that folder.
3. Answer the one-time questions. Then type your **SSH key passphrase** in the window titled **"Mentor DB tunnel"** when it opens.
4. The browser opens http://localhost:5173/login. Keep the **tunnel**, **backend** and **frontend** windows open; close them to stop.

Next time, double-clicking the file just starts everything, because setup is skipped once it's done.

| Option | Use |
|---|---|
| `start-mentor-mentee.bat --reinstall` | Force `npm ci` + Prisma generate (after a `package-lock.json` change) |
| `start-mentor-mentee.bat --setup-only` | Install and configure without starting anything |
| `start-mentor-mentee.bat --no-browser` | Don't open the browser |
| **`start-mentor-mentee-live.bat`** (or `start-mentor-mentee.bat --live`) | Serve the **captured live production frontend** (`live-release/`, `npm run dev:live`) at http://127.0.0.1:5173 instead of the editable source |

> **Live vs source mode:** live mode shows exactly what production runs. Fixes that only exist in `src/` (not yet deployed) are **not** visible there. Use `start-mentor-mentee.bat` to test new fixes. To switch modes, close the **Mentor frontend** window first, since both modes use port 5173.

## What the script does automatically
1. Installs **Git** and **Node.js LTS** with `winget` if they're missing. This happens once; you may need to double-click again afterwards.
2. Clones the other branch next to this one, giving this layout:
   ```
   <your-folder>/
   ├── frontend/   (vps-frontend-latest)
   └── backend/    (vps-backend-latest)
   ```
3. Runs `npm ci` in both folders. If npmjs.org is blocked on your network, it retries via the npmmirror registry (package hashes are still verified against `package-lock.json`).
4. Generates the Prisma client.
5. Creates `backend/.env`, `frontend/.env` and `backend/.env.tunnel`. All three are **git-ignored**. Secrets are generated randomly, and email, Redis and Cloudinary are left empty.
6. Opens the SSH tunnel to the dev database, then starts the backend (`:5000`) and frontend (`:5173`).

## Manual steps (one time, the script can't do these)

| # | What | Where to get it |
|---|---|---|
| 1 | **GitHub access** to `devsudhanshu-bel/Mentor-Mentee` | Repository owner (collaborator invite) |
| 2 | **SSH private key** for the dev server. Save it as `%USERPROFILE%\.ssh\mentor_dev_ed25519` (the default the script offers), plus its **passphrase** | Team lead, through a secure channel. Never by email or chat |
| 3 | **Dev server address** and **SSH username** | Team lead (the script asks the first time) |
| 4 | **Dev database username and password** (your own dev account on `mentor_mentee_dev`) | Team lead (the script asks the first time) |
| 5 | **App login** for testing: the shared password of the cloned dev accounts | Team lead. Don't write it in the repo |

## Rules
- The dev database is a **shared clone**. Everything you save is visible to other developers. Read `docs/MENTOR-FIXES-TESTING.md` before testing.
- **Never** put production credentials in `.env`, and never commit `.env*` files.

## Troubleshooting

| Problem | Fix |
|---|---|
| "A required tool was just installed…" | Close the window and double-click the `.bat` again |
| `winget` is not available | Install Git (https://git-scm.com) and Node.js 22+ LTS (https://nodejs.org) manually |
| The tunnel never connects | Check the passphrase, key path, server address and username. To re-enter them, delete `backend/.env.tunnel` and run again |
| Pages show errors after the laptop slept | The tunnel dropped. Close the tunnel window and run the `.bat` again |
| "Port 5000 is used by another program" | Stop whatever is using it (another backend or a Docker container), then run again |
| Wrong DB login | Delete `backend/.env`, then run again to re-enter it (new secrets are generated) |
| `npm ci` fails | Check your internet connection or proxy. Run `start-mentor-mentee.bat --reinstall` |
