# Mentor-Mentee Portal Sync (browser extension)

Lets the **Sync** button on the Attendance and Academics pages read your tables from
ESPro / Knowledge Pro automatically, in your own browser, after you log in yourself.

## What it does and doesn't do

- Runs only on `*.christuniversity.in` pages and the Mentor-Mentee app.
- Reads tables and visible text **only while a Sync popup is open** in Mentor-Mentee.
- Sends them only to that open Mentor-Mentee tab. Nothing is stored or sent anywhere else.
- Never reads form fields or your password, and never types, submits forms or logs in.
- Only when you click **Fetch all completed semesters**, it switches the Semester selector on the
  ESPro attendance page to each completed semester to read it (display only).
- Saving still needs you to click **Review → Save** in Mentor-Mentee.

## Install for testing (Chrome or Edge)

1. Open `chrome://extensions` (Edge: `edge://extensions`).
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and choose this `browser-extension` folder.
4. Reload any open Mentor-Mentee tab.

## Use

1. In Mentor-Mentee, open Attendance (or Academics) and click **Sync**.
   The popup says "Portal Sync extension connected".
2. Click the sign-in link, log in to ESPro (or Knowledge Pro) with your own account.
3. Open your Attendance page (or CIA marks and final marks card pages).
   The popup updates by itself.
4. Click **Review**, check the semester, then **Save**.

## Publishing to the Chrome Web Store

`manifest.json` here is for local testing (app at `127.0.0.1:5173` / `localhost:5173`).
Build the store zip with your live address instead; the source files are not changed:

```
cd frontend
node browser-extension/package-extension.mjs --app-origin https://YOUR-LIVE-DOMAIN
```

The zip lands in `frontend/extension-dist/`. Listing text, permission justifications and
privacy answers are in [STORE_LISTING.md](STORE_LISTING.md); the privacy policy page is
`public/portal-sync-privacy.html` on the live site.
