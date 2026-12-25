import { Link } from "react-router-dom";

import PublicLayout from "../../components/layouts/PublicLayout";

const FEATURES = [
  ["Meetings", "Mentors schedule one-to-one, group and recurring meetings. Students see the time, place or joining link for each one."],
  ["Academic progress", "Marks, attendance and backlogs sit in one place, so a mentor can spot a problem early and talk about it."],
  ["Achievements and documents", "Students upload certificates, internships, research and activities for their mentor to review."],
  ["Messages", "Students and their mentor can write to each other between meetings."],
];

const About = () => (
  <PublicLayout>
    <h1 className="max-w-3xl text-3xl font-bold leading-tight text-[#142970] sm:text-4xl">
      Mentor-Mentee Portal keeps students and their faculty mentors in step
    </h1>
    <p className="mt-5 max-w-2xl text-lg leading-relaxed">
      It is the mentoring website of the Department of AI &amp; Data Science Engineering at
      CHRIST University. Every student has a faculty mentor, and the portal is where they plan
      meetings, follow progress and keep records.
    </p>

    <dl className="mt-10 grid gap-x-12 gap-y-8 sm:grid-cols-2">
      {FEATURES.map(([title, text]) => (
        <div key={title}>
          <dt className="font-semibold text-slate-900">{title}</dt>
          <dd className="mt-1.5 leading-relaxed">{text}</dd>
        </div>
      ))}
    </dl>

    <section className="mt-12 rounded-xl border border-slate-200 bg-slate-50 p-6 sm:p-8">
      <h2 className="text-xl font-bold text-[#142970]">Why the portal connects to Google Calendar</h2>
      <p className="mt-3 max-w-3xl leading-relaxed">
        Students and mentors can choose to sync their mentoring meetings to their own Google
        Calendar, so they get reminders. The portal creates a separate calendar called
        “Mentor-Mentee Meetings” and adds, updates and removes meetings only there. It cannot see
        or change any other calendar or event. Connecting is optional and can be undone at any time.
      </p>
      <p className="mt-3">
        <Link to="/privacy#google" className="font-medium text-blue-700 underline underline-offset-4">
          How we handle Google data
        </Link>
      </p>
    </section>

    <section className="mt-12 max-w-2xl">
      <h2 className="text-xl font-bold text-[#142970]">Who can use it</h2>
      <p className="mt-3 leading-relaxed">
        Accounts are created by the department for its own students and faculty. If you are a
        student signing in for the first time, use Forgot Password on the sign-in page to set your
        password.
      </p>
    </section>
  </PublicLayout>
);

export default About;
