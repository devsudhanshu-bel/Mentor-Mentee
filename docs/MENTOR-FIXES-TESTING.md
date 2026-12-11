# Mentor Fixes: Step-by-Step Testing Guide

**Purpose:** manually verify every Mentor feature and every Mentor bug fix before committing or deploying.

**Applies to:**
- `vps-frontend-latest` and `vps-backend-latest`, with the Mentor fixes made on 10 Dec 2026 (changed files are listed in Part 15)

> ⚠️ Test **only** on the local demo or on `mentor_mentee_dev`. Never on production.

---

## Part 0: Setup (after pulling)

### 0.1 Get the code
Pull **both** branches. Each one lives in its own folder:

```bash
git -C frontend pull   # vps-frontend-latest
git -C backend pull    # vps-backend-latest
```

**No new npm packages were added.** If `node_modules` already exists in each folder, you don't need to reinstall. On a fresh clone, run `npm ci` in both folders, then this in `backend/`:

```bash
npm run prisma:generate:all
```

**No database migration or schema change is needed.**

### 0.2 Environment files (not in git)
- `backend/.env`:
  - `NODE_ENV=development`
  - `NEW_DATABASE_URL` and `DATABASE_URL` → your dev account on `127.0.0.1:5433/mentor_mentee_dev`
  - `CLIENT_URL=http://localhost:5173`
  - your own `JWT_SECRET` and `FILE_ACCESS_SECRET`
  - leave SMTP, Redis and Cloudinary **empty**
- `frontend/.env`:
  - `VITE_API_URL=http://localhost:5000/api`
  - `VITE_SOCKET_URL=http://localhost:5000`

Get your dev database credentials from the team. **Never use production values.**

### 0.3 Start everything
1. Open the **SSH tunnel** to the dev server with your own key, and keep this window open:
   ```bash
   ssh -N -T -o ExitOnForwardFailure=yes -o ServerAliveInterval=30 -i <your-key> \
     -L 127.0.0.1:5433:127.0.0.1:5433 <your-dev-user>@<dev-server>
   ```
2. Start the backend, from `backend/`:
   ```bash
   npm run dev
   ```
   Check http://localhost:5000/. It should return `"success": true`.
3. Start the frontend, from `frontend/`:
   ```bash
   npm run dev
   ```
   Open http://localhost:5173/login.

> **If pages suddenly show errors**, the tunnel has probably dropped (sleep or a network change). Restart step 1.

### 0.4 Accounts
All cloned dev accounts share one password; ask the team, and **don't write it anywhere in the repo**.

| You need | How to pick one |
|---|---|
| **Mentor with mentees** (for group-meeting tests) | Any active mentor with 2+ active mentees |
| **One of that mentor's students** | Use an email from that mentor's **My Students** list |
| **A student NOT assigned to that mentor** | Any student of another mentor (for Part 10) |
| **Admin** | The dev admin account (ask the team) |

Note these IDs for the URL tests in Parts 10 and 11. The ID is the long code in the address bar on a student page:
- `<MY-STUDENT-ID>`: one of your mentor's students
- `<OTHER-STUDENT-ID>`: a student of a different mentor

### 0.5 ⚠️ Shared-data rules
- The dev database is **shared**. Everything you save is visible to other developers: document reviews, meetings, projects, chat and assignments.
- Use **one agreed test student** and clearly named test items, e.g. a meeting titled `TEST – delete me`.
- Tests marked **⚠️ irreversible** or **throwaway-DB only** must be run on a **throwaway local database**, never on the shared one:
  - Postgres in Docker
  - then, from `backend/`: `npx prisma db push --schema=prisma/schema.hod.prisma`
  - point `.env` at it, using host `localhost` and database name `mentor_mentee_dev` so the dev no-SSL rule applies
- **Never** test password changes on a real person's dev account.

### 0.6 Tools to keep open while testing
- Browser **DevTools** (F12): the **Console** tab for red errors, and the **Network** tab (filter `api`) for 4xx/5xx responses.
- The **backend terminal**, for request logs.
- **Two browser windows** for chat tests (one normal, one Incognito).

Mark every test ✅ / ❌ / ⏭ in the results template at the end.

## Part 1: Login and session

| ID | Steps | Expected |
|---|---|---|
| L-01 | Go to `/login` → enter mentor email + password → **Sign In** | Redirects to `/mentor/dashboard` |
| L-02 *(throwaway-DB only)* | Log in as **a mentor account that has never logged in** (first login) | Forced to `/change-password`. Can't open `/mentor/dashboard` until the password is changed |
| L-03 *(throwaway-DB only)* | On `/change-password`, set a new password (8+ chars) → submit | Redirects to the mentor dashboard. Old password no longer works |
| L-04 | Log in with a wrong password | "Invalid credentials" message; stays on login |
| L-05 | While logged in as mentor, open `/admin/dashboard` in the address bar | Sent back to `/login` (mentors can't open admin pages) |
| L-06 | While logged in as mentor, open `/student/dashboard` | Sent back to `/login` |
| L-07 | Click **Logout** in the sidebar | Returns to login. Pressing Back doesn't show mentor data |
| L-08 | Log in as mentor → DevTools → Application → Local Storage → change `accessToken` to `abc` → open a student's **Internships** tab | Redirected to login. No silent empty screen. *Note: the M-06 change (`services/mentorInternshipService.js`) is not imported by any screen, so no UI test exercises it. This test checks the page's own (axios) 401 handling* |

---

## Part 2: Dashboard and My Students

| ID | Steps | Expected |
|---|---|---|
| D-01 | Open `/mentor/dashboard` | Welcome banner with the mentor's name; stats load; no console errors |
| D-02 | Check the stat cards (students, meetings, etc.) | Numbers match this mentor's data (e.g. the mentee count equals the My Students list) |
| D-03 | Mentoring attendance panel on the dashboard | Shows assigned mentees with Present/Absent options for a date |
| S-01 | Open `/mentor/students` | **Only this mentor's assigned students** are listed |
| S-02 | Search by name / register number in the list | The list filters correctly |
| S-03 | Click a student | Opens `/mentor/students/<id>/overview` |

---

## Part 3: Student detail tabs (as mentor)

Open a student you mentor, then click each tab.

**For every tab, check:**
1. The **mentor** sidebar is shown: Dashboard, Meetings, Projects, Profile.
2. The top-right shows your name and **"Mentor"**.
3. Data loads, and there are no red errors in Console or Network.
4. **Back to My Students** works.

| ID | Tab | Extra checks |
|---|---|---|
| T-01 | Overview | Profile, CGPA/attendance cards, assigned mentor, mentoring attendance summary |
| T-02 | Academics | Semesters, subjects, SGPA trend, backlogs |
| T-03 | Attendance | Subject-wise attendance; semester switcher works |
| T-04 | Internships | List of the student's internships; details open |
| T-05 | Research | Research uploads listed; view/download works |
| T-06 | Co-Curricular | Uploads listed with status |
| T-07 | Extra-Curricular | Uploads listed with status |
| T-08 | Documents | All documents; filter by category |
| T-09 | Certificates | Certificates listed |
| T-10 *(fix M-01)* | **Awards & Achievements** | ✅ **Mentor** sidebar (not the admin one with Mentors/Assignments) · ✅ name shows **"Mentor"**, not "Administrator" · ✅ **no red "You do not have permission" box** · ✅ Network shows `GET /api/mentor/students/<id>/awards-achievements/dashboard → 200` (no `/api/admin/...` calls) |
| T-11 | **Download Report** button (any tab) | A PDF downloads. The file name ends with today's **India** date, e.g. `…_Report_2026-12-10.pdf` *(fix M-07)* |

### 3.1 Document review (verification)

> ⚠️ **the shared dev database:** verifying or requesting corrections changes a real cloned record that other developers see. Use one agreed test student, or run this section on a throwaway DB.

Repeat on Research, Co-Curricular, Extra-Curricular, Awards and Certificates.

| ID | Steps | Expected |
|---|---|---|
| R-01 | Click an item → **Verify** (or the equivalent action) | Status changes to **Verified**; a success message appears |
| R-02 | On another item → **Request corrections** with a remark | Status = Corrections requested; the remark is saved |
| R-03 | Log in as that **student** → open the same section | The student sees the new status and your remark |
| R-04 *(fix X-03)* | Log in as **a student who has at least one extra-curricular upload** → `/student/extra-curricular` | The page shows the activity list (**no blank white page**); no `iconWrapper is not defined` error in the console |

---

## Part 4: Internship verification

| ID | Steps | Expected |
|---|---|---|
| I-01 | Student tab → **Internships** → open a "Pending initial verification" internship | Details + offer letter visible |
| I-02 | **Approve** the initial verification with a remark | Status changes; it leaves the initial queue |
| I-03 | **Reject** another with a remark | Status Rejected; the student sees the remark |
| I-04 | As the student, request completion (upload a certificate) → as mentor, open the completion queue | The internship appears for completion review |
| I-05 | Approve the completion with a **rating** | Status Completed; the rating is saved |
| I-06 | Open an internship's **review history** | Shows the initial and completion review entries |

---

## Part 5: Meetings (most important)

Open `/mentor/meetings`.

> ⚠️ **the shared dev database:** title every test meeting `TEST – delete me` and cancel it when you're done. Completed meetings can't be reverted.

### 5.1 Individual meetings

| ID | Steps | Expected |
|---|---|---|
| M-01 | **Schedule** a meeting: pick a mentee, title, date/time, mode **In person** + venue | Appears in the list as **Scheduled** |
| M-02 | Schedule with mode **Online** but **no link** | Error: meeting link is required |
| M-03 | Schedule with the end time **before** the start time | Error: end must be after start |
| M-04 | **Edit/reschedule** a scheduled meeting | New time saved |
| M-05 | **Start** the meeting | Status **In progress**; the meeting workspace opens |
| M-06 | In the workspace, **save notes** | Notes saved; still there after a page refresh |
| M-07 | **Add a discussion point**, edit it, delete it | Each action is saved |
| M-08 | **Save feedback** | Saved |
| M-09 | **Complete** the meeting | Status **Completed**; the start/complete buttons disappear |
| M-10 | Try to complete it again (if the UI allows) | Refused (already completed) |
| M-11 | Schedule another → **Cancel** it | Status Cancelled |
| M-12 | Schedule another → **No-show** | Status No-show |
| M-13 | Schedule a **follow-up** from a completed meeting | A new meeting linked to the original |
| M-14 | As the **student**, open `/student/mentor-meetings` | Sees the meetings, notes/discussion points and feedback (read-only) |

### 5.2 Recurring meetings

| ID | Steps | Expected |
|---|---|---|
| M-15 | Create a **recurring series** (Weekly) | Multiple scheduled meetings created |
| M-16 | **Cancel** the series | Future meetings in the series are cancelled |

### 5.3 Group meetings and timer (needs a mentor with 2+ mentees; any mentor with 2+ mentees)

| ID | Steps | Expected |
|---|---|---|
| G-01 | Schedule a meeting for **all mentees** | One group card; each student has their own record |
| G-02 | Open the group → **activate mentee A** | mentee A's timer starts counting |
| G-03 | Wait ~30 s → **switch to mentee B** | mentee A's timer stops (time kept); mentee B's starts |
| G-04 | **Pause** mentee B | The timer stops; the accumulated time stays |
| G-05 | Resume mentee A, then **close the laptop lid / disconnect Wi-Fi for 1 minute** → reconnect | The timer counted at most about 15 s after the last heartbeat (no runaway time) |
| G-06 | Refresh the page while a timer runs | The timer continues from the server value |
| G-07 | Notes/feedback for mentee A and mentee B | **Separate** per student |
| G-08 | **Complete** mentee A, then mentee B | Each completes independently |

---

## Part 6: Chat (fixes M-02, M-05)

Use **Window A = your mentor** and **Window B (Incognito) = one of that mentor's students**. 

| ID | Steps | Expected |
|---|---|---|
| C-01 | A: `/mentor/meetings` → open the **Discussion** drawer → select that student | Previous messages load |
| C-02 | B: `/student/mentor-meetings` → open the chat with the mentor | Previous messages load |
| C-03 | A: send "hello from mentor" | Appears in **B within ~1 second, without refreshing** |
| C-04 | B: send "hello from student" | Appears in **A within ~1 second, without refreshing** |
| C-05 | Send 3 messages quickly from A | Each appears **once** in A and B (no duplicates) |
| C-06 | Stop the backend for 20 s (Ctrl+C), send nothing, start it again (`npm run dev`) | Chat reconnects. New messages appear (within 15 s via the fallback refresh) |
| C-07 | Log in as **a student of a different mentor** in a third window → open the chat | They never see the A ↔ B messages |

---

## Part 7: Projects

| ID | Steps | Expected |
|---|---|---|
| P-01 | `/mentor/projects` → choose a student → **create a project** (title, type, deadline) | Listed for the student |
| P-02 | As the student, `/student/projects` → open it → **upload a submission** | Upload succeeds |
| P-03 | As the mentor, open the project | The submission can be viewed/downloaded |
| P-04 | Exchange messages in the project thread | Both sides see them; the unread count updates |
| P-05 | Mentor changes the project **status** | The student sees the new status |

---

## Part 8: Mentoring attendance

| ID | Steps | Expected |
|---|---|---|
| A-01 ⚠️ **irreversible** | Dashboard attendance panel → choose today → mark mentees Present/Absent → **Save**. *throwaway-DB only, unless the team agrees a date* | Saved; the summary updates |
| A-02 | Try to change the same date again | Refused: a date can only be submitted once (by design) |
| A-03 | Open a student's **Overview** | Mentoring attendance summary shows the record |
| A-04 ⚠️ **irreversible** | Mark attendance **just after midnight** (or set the PC clock to 00:30). *throwaway-DB only* | Saved under **today's** date, not yesterday |

---

## Part 9: Profile and announcements

| ID | Steps | Expected |
|---|---|---|
| PR-01 | `/mentor/profile` → **Edit profile** → change qualification, office hours, links → save | Saved; shown after refresh |
| PR-02 | Upload a **profile picture** (JPG/PNG/WebP under the size limit) | The avatar updates in the header |
| PR-03 | Upload a **PDF or SVG** as the avatar | Rejected with a message |
| PR-04 | Remove the profile picture | Falls back to initials |
| AN-01 | Admin publishes an announcement to **Mentors** → mentor opens the notifications/announcements | The announcement is visible and can be marked read |

---

## Part 10: Security checks (fix M-03, M-05)

### 10.1 In the browser

| ID | Steps | Expected |
|---|---|---|
| X-01 | As your mentor, open `/mentor/students/<OTHER-STUDENT-ID>/overview` (a student of another mentor) | Error/permission message; **none of that student's data** shown |
| X-02 | Same for each tab: `/academics`, `/research`, `/awards-achievements`… | All refused |

### 10.2 From PowerShell
Paste a mentor token from DevTools → Local Storage → `accessToken` into `$T`. Then run each call in turn.

1. Set the mentor token:
   ```powershell
   $T = "<paste your mentor token>"
   ```
2. Set the ID of a student who is **not** your mentor's mentee:
   ```powershell
   $OTHER = "<OTHER-STUDENT-ID>"
   ```
3. A not-your-mentee request. Expected: **403**.
   ```powershell
   curl.exe -s -o NUL -w "%{http_code}`n" -H "Authorization: Bearer $T" http://localhost:5000/api/mentor/students/$OTHER/research
   ```
4. No token at all. Expected: **401**.
   ```powershell
   curl.exe -s -o NUL -w "%{http_code}`n" http://localhost:5000/api/mentor/students/$OTHER/research
   ```
5. An admin route with a mentor token. Expected: **403**.
   ```powershell
   curl.exe -s -o NUL -w "%{http_code}`n" -H "Authorization: Bearer $T" http://localhost:5000/api/admin/mentors
   ```

| ID | Check | Expected |
|---|---|---|
| X-03 | Command in step 3 | 403 |
| X-04 | Command in step 4 | 401 |
| X-05 | Command in step 5 | 403 |
| X-06 | Socket privacy: covered by **C-07**. A socket with no login is rejected ("Authentication required"); this was verified by the automated chat test during development | C-07 passes |

---

## Part 11: Regression on shared Admin pages (fix FE-003)

These mentor files also power admin screens, so test them as **admin** too.

1. Log in as `admin@example.com`.
2. Open each of these, replacing `<S1>` with `<MY-STUDENT-ID>` (any student who has uploads and an internship):
   - `/admin/overview/students/<S1>/research`
   - `/admin/overview/students/<S1>/co-curricular`
   - `/admin/overview/students/<S1>/extra-curricular`
   - `/admin/overview/students/<S1>/internships`
   - `/admin/overview/students/<S1>/awards-achievements`
   - and `overview`, `academics` and `attendance` for the same student

| ID | Check | Expected |
|---|---|---|
| AD-01 | Each page | **Admin** sidebar (Mentors, Students, Assignments…) and "Administrator" |
| AD-02 | Each page | Data loads; **no** "You do not have permission" box |
| AD-03 | Backend log while browsing | **No** `403` on `/api/mentor/...` |
| AD-04 | `/admin/assignments` with the active term named "Semester 3" | **No** "Internal Server Error" banner *(fix X-07)* |
| AD-05 ⚠️ **shared data** | Assign a student to a mentor (*throwaway DB, or reassign back afterwards*) | Success. The mentor sees the new student in My Students; the database `assignedBy` = the admin *(fix X-09)* |
| AD-06 *(fix FE-003)* | As admin, open the Internships tab of a student who has an internship **pending review** | The pending item appears in the review queue. Network shows `GET /api/admin/student-profile/internships/initial?studentId=… → 200` (not 400) |
| AD-07 *(fix X-07)* | `/admin/assignments` → open **Change term** → submit with the **start date empty** | A readable message (e.g. "Start date is required"), **not** "Internal Server Error". Network shows **400** |
| AD-08 *(fix X-07)* | API check with an admin token: see the command below | **400** "At least one valid student must be selected" (before the fix: 201 "0 student(s) assigned") |

AD-08 command (`$A` = admin token from Local Storage; `<MENTOR-TEACHER-ID>` and `<TERM-ID>` from the Assignments page network calls):
```powershell
curl.exe -s -X POST http://localhost:5000/api/admin/assignments -H "Authorization: Bearer $A" -H "Content-Type: application/json" -d '{"studentIds":[null,""],"teacherId":"<MENTOR-TEACHER-ID>","termId":"<TERM-ID>"}'
```

---

## Part 12: Error handling (fix M-04)

| ID | Steps | Expected |
|---|---|---|
| E-01 | Stop the backend → refresh a mentor page | A friendly error/empty state, not a white screen |
| E-02 | Open an unknown route, e.g. `/mentor/xyz` | Redirects to login/dashboard (no crash) |
| E-03 | *(dev only)* Temporarily throw an error in any mentor component | **"Something went wrong"** screen with **Reload** and **Back to dashboard** buttons |

---

## Part 13: Responsive and basic accessibility

| ID | Steps | Expected |
|---|---|---|
| U-01 | DevTools → device toolbar → **iPhone (375 px)**: dashboard, students, a student tab, meetings, chat | No horizontal scroll; the sidebar collapses to a menu; buttons are reachable |
| U-02 | **Tablet (768 px)** | Layout adapts; tables scroll inside their container |
| U-03 | Keyboard only (Tab/Enter) on login and meeting scheduling | All fields and buttons are reachable; focus is visible |

---

## Part 14: Automated checks (optional, for developers)

1. Lint the changed mentor files:
   ```powershell
   cd frontend
   npx eslint src/pages/Mentors src/components/Mentors
   ```
   Expected: no `no-undef` or `rules-of-hooks` errors.
2. Production build check (writes to a temp folder, not `dist`):
   ```powershell
   npx vite build --outDir ../fe-dist-check --emptyOutDir
   ```
   Expected: "built in …" with no errors.


---

## Part 15: Changed files and the tests that cover them

| Change | Files | Tests |
|---|---|---|
| Extra-curricular crash | `frontend/src/components/ExtraCurricular/ExtraCurricularActivityCard.jsx` | R-04 |
| Error boundary | `frontend/src/main.jsx`, `frontend/src/components/common/ErrorBoundary.jsx` (new) | E-03 |
| Mentor Awards tab | `frontend/src/pages/Mentors/Students/AwardsAchievements.jsx` | T-10, AD-01 |
| Admin/mentor switch on the 4 shared pages | `…/Mentors/Students/{Research,CoCurricular,ExtraCurricular,Internships}.jsx` | T-04–T-07, AD-01–AD-03, AD-06 |
| Live chat (mentor drawer) | `frontend/src/components/Mentors/Discussion/ChatWindow.jsx` | C-01–C-07 |
| Socket login + chat rooms | `backend/src/server.js`, `backend/src/modules/chat/messages.service.js` | C-01–C-07, X-06 |
| Expired-login handling | `frontend/src/services/mentorInternshipService.js` (not imported by any screen) | none in the UI (see L-08 note) |
| Per-router mentor guards | 13 × `backend/src/modules/mentor/routes/*.routes.js`, `backend/src/middleware/auth.middleware.js` | X-01–X-05, plus Parts 3, 5 and 8 as regression |
| Report file name in India time | `backend/src/modules/mentor/controllers/studentReport.controller.js` | T-11 |
| Term change: structured fields + 4xx errors | `backend/src/modules/admin/term-change/termChange.service.js` | AD-04, AD-07 |
| Assignment validation + audit field | `backend/src/modules/admin/assignments/assignment.{controller,service}.js` | AD-05, AD-08 |
| Dead files removed | `frontend/src/pages/Mentors/Discussions.jsx`, `backend/src/services/mentorOverviewService.js` | Part 14 build; backend starts |

## Results template

| ID | Result (✅/❌/⏭) | Notes / screenshot / error |
|---|---|---|
| L-01 | | |
| L-02 | | |
| … | | |

**Sign-off before committing:**
- [ ] All of Parts 1–12 pass
- [ ] No red console errors on any mentor page
- [ ] No 4xx/5xx in the backend log except the deliberate negative tests (Part 10)
- [ ] Part 11 (admin regression) passes
