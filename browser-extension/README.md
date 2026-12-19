# Mentor-Mentee Portal Sync (browser extension)

Lets the **Sync** button on the **Attendance** page import a student's own attendance from
ESPro, in their own browser, after they log in to ESPro themselves.
(Marks / Knowledge Pro sync is paused for now.)

## What it does and doesn't do

- Runs only on ESPro pages (`cue.` / `kp.` / login subdomains of `christuniversity.in`, not the
  main university site or the campus Wi-Fi page) and on the Mentor-Mentee app.
- Reads tables and visible text **only while a Sync popup is open** in Mentor-Mentee, and sends
  them only to that open Mentor-Mentee tab. Nothing is stored or sent anywhere else.
- Never reads form fields or your password; never types, submits forms or logs in.
- Only when you click **Fetch all completed semesters** does it switch ESPro's Semester selector
  (and, where a semester opens in Calendar View, the **Course Overview** tab) to read each
  completed semester. Display only.
- Only the **main course totals** are imported; Theory / Practical sub-rows are ignored
  (they are already included in the main total). The current semester is never synced.
- Nothing is saved until you click **Review → Save** in Mentor-Mentee.

## Testing it locally (testers who clone the repo)

### One-time setup
1. Clone both branches and install as usual (frontend + backend), with `npm install` in each.
   In `backend/`, also run `npm run prisma:generate:all`.
2. Start the dev database tunnel, the backend (`npm run dev` in `backend/`) and the frontend.
   Use **http://127.0.0.1:5173** (or http://localhost:5173) — the extension only talks to these.
3. Load the extension in **Chrome or Edge**:
   1. Open `chrome://extensions` (Edge: `edge://extensions`).
   2. Turn on **Developer mode** (top right).
   3. Click **Load unpacked** and choose this folder: `frontend/browser-extension`.
   4. Check the card shows **Mentor-Mentee Portal Sync** and the current version.
   5. Optional: pin it (puzzle icon → pin). Its icon shows **ON** while a Sync is open.

### Run a sync
1. Sign in to Mentor-Mentee as a **student**, open **Attendance**, click **Sync**.
   The line under the login link must be **green: "Portal Sync extension connected"**.
2. Click **Open ESPro** (opens a new tab in the same browser) and log in with your own ESPro
   account; complete the verification if asked.
3. Back in Mentor-Mentee, click **Fetch all completed semesters**. Watch the ESPro tab step
   through the semesters; the popup shows progress and ends with **"Finished: read N of N…"**.
4. Click **Review**: one block per completed semester, main courses only. Check the numbers,
   then **Save**. The Attendance page refreshes with the saved data.

### If something looks wrong
- **"extension was not found"** — reload the extension (↻ on its card), then press
  **Ctrl + Shift + R** on the Mentor-Mentee tab. It reconnects within a few seconds.
- **"Extension context invalidated"** on the extension's Errors page — harmless leftovers from
  tabs opened before the extension was (re)loaded. Close or reload old ESPro /
  christuniversity.in tabs, then **Clear all**.
- **Nothing arrives ("Pages received: 0")** — make sure the ESPro tab is in the **same browser**
  and you are logged in; click **Fetch all completed semesters** again.
- **A semester shows the wrong subjects** — the grey status line in the popup and the
  "Pages received … last:" line help; send a screenshot of the popup and of that ESPro page.
- After changing the extension's code, click ↻ on its card to load the change.

## Publishing to the Chrome Web Store

`manifest.json` here is for local testing (app at `127.0.0.1:5173` / `localhost:5173`).
Build the store zip with the live address instead; the source files are not changed:

```
cd frontend
node browser-extension/package-extension.mjs --app-origin https://adse-mentoring.com
```

The zip lands in `frontend/extension-dist/`. Listing text, permission justifications and
privacy answers are in [STORE_LISTING.md](STORE_LISTING.md); the privacy policy page is
`public/portal-sync-privacy.html`, served at `https://adse-mentoring.com/portal-sync-privacy.html`
once the website with this feature is deployed.
