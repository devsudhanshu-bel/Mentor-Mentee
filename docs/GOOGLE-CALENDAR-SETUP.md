# Google Calendar sync: setup

Students and mentors click **Sync with Google Calendar** above their meeting calendar, choose any Google account, and their upcoming meetings are added. New, changed and cancelled meetings follow automatically.

The portal creates its own **Mentor-Mentee Meetings** calendar in that account and has access to that calendar only. Agenda, description, notes and feedback are never sent to Google.

Until the three settings in step 2 are filled in, the feature is off and the button is hidden.

## 1. Google Cloud (one time)

Use a college-owned Google account, so the project does not depend on one person.

1. Open https://console.cloud.google.com and create a project, e.g. `Mentor-Mentee Portal`.
2. **APIs & Services > Library**: enable **Google Calendar API**.
3. **Google Auth Platform** (OAuth consent screen):
   - Audience: **External**, because people may use a personal Gmail.
   - Data access: add `openid`, `.../auth/userinfo.email` and `https://www.googleapis.com/auth/calendar.app.created`. Note whether Google lists the calendar one as sensitive: that decides whether an extra review is needed.
   - Add your testers under **Test users**.
4. **Clients > Create client > Web application**. Authorized redirect URIs, exactly:
   - `http://localhost:5173/google-calendar`
   - `https://adse-mentoring.com/google-calendar`
   - `https://www.adse-mentoring.com/google-calendar`
5. Keep the client ID and client secret private. Never commit them or send them in chat.

While the app is in **Testing**, only listed test users can connect and they must reconnect every 7 days. Before opening it to everyone, publish the app and complete the verification Google asks for. That includes a public home page and a privacy policy on a domain you have verified.

## 2. Backend settings

```
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_TOKEN_KEY=
```

`GOOGLE_TOKEN_KEY` encrypts the stored Google tokens. Generate a different one for each server:

```
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

If it changes, stored connections can no longer be read and everyone has to connect again.

## 3. Database

Run `prisma/migrations/20261223000000_add_google_calendar_connections/migration.sql` once per database, before deploying the backend. It only adds one new table. Try it on the test database first, take a backup before production, and do not use `prisma migrate` on production.

## 4. How it behaves

- Reminders: 1 hour and 10 minutes before (`REMINDER_MINUTES` in `googleCalendar.service.js`).
- One way only: changes made in Google do not come back to the portal. An event deleted in Google comes back when the person clicks **Sync now**, or when that meeting changes; background syncs leave it deleted.
- A mentor's group meeting appears once.
- If Google is unavailable the meeting is still saved, and the sync is retried every 5 minutes.
- Disconnect removes the calendar from Google and deletes the stored token.
