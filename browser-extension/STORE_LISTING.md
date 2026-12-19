# Chrome Web Store submission – Mentor-Mentee Portal Sync

Everything to paste into the Chrome Web Store Developer Dashboard. Fields marked **(you)** need a value
only you have.

## 1. Build the upload zip

```
cd frontend
node browser-extension/package-extension.mjs --app-origin https://YOUR-LIVE-DOMAIN
```

Upload `frontend/extension-dist/mentor-mentee-portal-sync-<version>.zip`.
For each later update, raise the version: `--version 1.0.1` (or edit `manifest.json`).

## 2. Store listing

**Name:** Mentor-Mentee Portal Sync

**Summary (max 132 characters):**
Copy your own attendance from ESPro into Mentor-Mentee, after you log in yourself.

**Description:**
> Mentor-Mentee Portal Sync fills your Mentor-Mentee Attendance page from ESPro, so you don't have to type it in.
>
> How it works
> 1. In Mentor-Mentee, open Attendance and click Sync.
> 2. Open ESPro from the Sync window and log in with your own account.
> 3. Click "Fetch all completed semesters". The extension steps through ESPro's semester selector and reads each completed semester's course attendance (main course totals only).
> 4. Back in Mentor-Mentee, check the numbers and click Save.
>
> Privacy
> • Works only on ESPro (christuniversity.in) and the Mentor-Mentee website, and only while a Sync is open.
> • Never sees your password, never types, submits forms or logs in for you. It only switches ESPro's semester selector and view when you ask it to fetch.
> • Nothing is saved until you click Save. Your current semester is never synced.

**Category:** Education

**Language:** English

**Icon:** `browser-extension/icons/icon128.png`

**Screenshots (you):** at least one, 1280×800 or 640×400. Suggested: the Sync popup showing found
attendance, and the Review step.

**Small promo tile (optional, 440×280):** skip for an unlisted release.

## 3. Privacy practices tab

**Single purpose:**
Lets a student copy their own attendance from the university portal (ESPro) into their Mentor-Mentee account.

**Permission justifications:**

| Permission | Justification |
|---|---|
| `storage` | Remembers, for the current browser session only, which Mentor-Mentee tab has a Sync open, so portal pages know whether to read their tables. |
| `scripting` | Adds the attendance reader to ESPro tabs that were already open before the student started a Sync, so they don't have to reload the page. |
| Host `*.christuniversity.in` | The university portal (ESPro) whose attendance the student syncs. |
| Host (your Mentor-Mentee domain) | The Mentor-Mentee website that receives the tables in the student's open Sync window. |

**Remote code:** No, I am not using remote code.

**Data usage – data collected:**
- ☑ **Personally identifiable information** (the register number on the page, used to confirm the student's own account)
- ☑ **Website content** (attendance tables from the portal pages)
- ☐ everything else (no authentication info, no browsing history, no location, no personal communications, no financial/health data, no user activity)

**Certify all three:**
- I do not sell or transfer user data to third parties, outside of the approved use cases
- I do not use or transfer user data for purposes that are unrelated to my item's single purpose
- I do not use or transfer user data to determine creditworthiness or for lending purposes

**Privacy policy URL:** `https://YOUR-LIVE-DOMAIN/portal-sync-privacy.html`
(the page ships with the frontend in `public/portal-sync-privacy.html`)

## 4. Distribution

- **Visibility (recommended to start): Unlisted.** Only people with the link can install it. Share the link with
  students from the Sync popup or an announcement. Switch to Public later if you want.
- **Regions:** India (or all regions).

## 5. Account (you)

- A Chrome Web Store developer account: https://chrome.google.com/webstore/devconsole
  (one-time US$5 registration, Google account with 2-step verification).
- Prefer an official/department Google account rather than a personal one, so the listing outlives any one person.

## 6. After it is published

1. Copy the extension's store link.
2. Put it in the Sync popup ("Install the extension") – tell Claude the link and it can add it.
3. Reviews usually take a few days; updates are reviewed again.
