import { useEffect } from "react";
import { useLocation } from "react-router-dom";

import PublicLayout, { CONTACT_EMAIL } from "../../components/layouts/PublicLayout";

const UPDATED = "23 December 2026";
const outside = "font-medium text-blue-700 underline underline-offset-4";

const Section = ({ id, title, children }) => (
  <section id={id} className="mt-10 scroll-mt-6">
    <h2 className="text-xl font-bold text-[#142970]">{title}</h2>
    <div className="mt-3 space-y-3 leading-relaxed [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5">{children}</div>
  </section>
);

const PrivacyPolicy = () => {
  const { hash } = useLocation();

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);

  return (
    <PublicLayout>
      <article className="max-w-3xl">
        <h1 className="text-3xl font-bold text-[#142970] sm:text-4xl">Privacy policy</h1>
        <p className="mt-3 text-sm text-slate-500">Mentor-Mentee Portal. Last updated {UPDATED}.</p>
        <p className="mt-6 leading-relaxed">
          This policy explains what the Mentor-Mentee Portal (adse-mentoring.com) stores about its
          users, why, and who can see it. The portal is run by the Department of AI &amp; Data
          Science Engineering, CHRIST University, for its own students and faculty.
        </p>

        <Section title="What we store">
          <ul>
            <li><strong>Account:</strong> name, username, email address, role, and a scrambled (hashed) form of your password. We cannot read your password.</li>
            <li><strong>Student profile:</strong> register number, programme, semester, date of birth, gender, blood group, nationality, religion, photo, addresses, phone numbers and other contact details you enter.</li>
            <li><strong>Parent or guardian details:</strong> names, contact details, occupation, qualification and income, where provided.</li>
            <li><strong>Academic and activity records:</strong> marks, attendance, backlogs, projects, internships, and the certificates and documents you upload.</li>
            <li><strong>Mentoring records:</strong> meetings, meeting notes, feedback, mentoring attendance, and messages between a student and their mentor.</li>
            <li><strong>Mentor profile:</strong> employee code, department, designation and contact details.</li>
          </ul>
        </Section>

        <Section title="How we use it">
          <p>
            We use this information to run the mentoring programme: to let you sign in, connect
            students with their mentor, plan and record meetings, follow progress, prepare mentoring
            reports, and send account emails such as password resets. We do not sell it or use it
            for advertising.
          </p>
        </Section>

        <Section title="Who can see it">
          <ul>
            <li>Students see their own records.</li>
            <li>Mentors see the records of the students assigned to them.</li>
            <li>Portal administrators in the department can see and manage records.</li>
          </ul>
          <p>
            Our hosting and email providers process data only to run the portal. We share information
            outside the University only when the law requires it, or when you ask us to, as with
            Google Calendar below.
          </p>
        </Section>

        <Section id="google" title="Google Calendar">
          <p>
            Syncing with Google Calendar is optional. It starts only when you click “Sync with Google
            Calendar”, choose a Google account and give permission.
          </p>
          <p><strong>What we access.</strong> The email address of the Google account you choose, and permission to create a calendar and manage events on calendars this portal created. We cannot see or change your other calendars or events.</p>
          <p><strong>What we send to Google.</strong> The title, date, time and place or joining link of your upcoming mentoring meetings, and the name of the person you are meeting (or the number of students, for a group). Agendas, notes and feedback are not sent.</p>
          <p><strong>What we store.</strong> Your Google email address, so you can see which account is connected; the ID of the calendar we created; and an access token, kept encrypted, so that changes to meetings can be updated automatically.</p>
          <p><strong>Sharing.</strong> We do not share, sell or transfer data received from Google, use it for advertising, or use it to train AI models. Nobody reads it except where needed for security, to comply with the law, or to fix a problem with your agreement.</p>
          <p><strong>Stopping it.</strong> Click “Disconnect” next to the calendar in the portal. We then delete the stored token and email address, and remove the “Mentor-Mentee Meetings” calendar from your Google account. You can also remove access at{" "}
            <a href="https://myaccount.google.com/connections" target="_blank" rel="noreferrer" className={outside}>myaccount.google.com/connections</a>; that stops the sync, but the calendar stays until you delete it.
          </p>
          <p>
            The Mentor-Mentee Portal’s use and transfer of information received from Google APIs
            adheres to the{" "}
            <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noreferrer" className={outside}>
              Google API Services User Data Policy
            </a>, including the Limited Use requirements.
          </p>
        </Section>

        <Section title="Cookies and browser storage">
          <p>
            We use one cookie, which keeps you signed in. Your browser also stores basic account
            details and display choices, such as text size, so pages load correctly. We do not use
            advertising or tracking cookies.
          </p>
        </Section>

        <Section title="How we protect it">
          <p>
            The site uses an encrypted (HTTPS) connection, access is limited by role, private
            documents need a signed-in user with permission, and repeated failed sign-ins are
            blocked for a while. No system is perfectly secure, so please tell us quickly if you
            think someone has used your account.
          </p>
        </Section>

        <Section title="How long we keep it">
          <p>
            We keep mentoring and academic records while they are needed for the mentoring programme
            and the University’s record-keeping. Google Calendar connection details are kept only
            until you disconnect.
          </p>
        </Section>

        <Section title="Your choices">
          <p>
            You can view and correct most of your profile in the portal. To ask for a copy, a
            correction or deletion of your information, or to ask a question about this policy, write
            to{" "}
            <a href={`mailto:${CONTACT_EMAIL}`} className={`${outside} break-all`}>{CONTACT_EMAIL}</a>.
            Some records may have to be kept where the University or the law requires it.
          </p>
        </Section>

        <Section title="Changes">
          <p>If this policy changes, we will update this page and the date at the top.</p>
        </Section>
      </article>
    </PublicLayout>
  );
};

export default PrivacyPolicy;
