import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

/* ========================= AUTH ========================= */

import Login from "./pages/auth/Login";
import ForgotPassword from "./pages/auth/ForgotPassword";
import ChangePassword from "./pages/auth/ChangePassword";

/* ========================= PROTECTED ROUTE ========================= */

import AdminProjectsLayout from "./components/layouts/AdminProjectsLayout";
import ProtectedRoute from "./routes/ProtectedRoute";
import PublicOnlyRoute from "./routes/PublicOnlyRoute";

/* ========================= COMMON ROUTE ========================= */

import ScrollToTop from "./components/common/ScrollToTop";
import FontSizeSettings from "./components/common/FontSizeSettings";

/* ========================= PUBLIC ========================= */

const About = lazy(() => import("./pages/public/About"));
const PrivacyPolicy = lazy(() => import("./pages/public/PrivacyPolicy"));

/* ========================= STUDENT ========================= */

const StudentShell = lazy(() => import("./student/Shell"));
const Home = lazy(() => import("./student/Home"));
const Marks = lazy(() => import("./student/Marks"));
const Attendance = lazy(() => import("./student/Attendance"));
const Mentor = lazy(() => import("./student/Mentor"));
const Projects = lazy(() => import("./student/Projects"));
const Portfolio = lazy(() => import("./student/Portfolio"));
const Profile = lazy(() => import("./student/Profile"));
const Settings = lazy(() => import("./student/Settings"));

// Old addresses, still used by bookmarks and earlier messages.
const MOVED = {
  progress: "profile",
  internships: "portfolio",
  documents: "portfolio",
  research: "portfolio?type=Research",
  awards: "portfolio?type=Awards",
  certificates: "portfolio?type=Certificates",
  "co-curricular": "portfolio?type=Activities",
  "extra-curricular": "portfolio?type=Activities",
};

/* ========================= STUDENT + MENTOR ========================= */

const GoogleCalendarCallback = lazy(() => import("./pages/GoogleCalendarCallback"));

/* ========================= MENTOR ========================= */

const MentorStudents = lazy(() => import("./pages/Mentors/Students/Students"));
const MentorMeetings = lazy(() => import("./pages/Mentors/Meetings"));
const MentorProfile = lazy(() => import("./pages/Mentors/Profile"));
const MentorProjects = lazy(() => import("./pages/Mentors/Projects/Projects"));
const MentorStudentProjects = lazy(() => import("./pages/Mentors/Projects/StudentProjects"));

/* ========================= MENTOR STUDENT ========================= */

const StudentOverview = lazy(() => import("./pages/Mentors/Students/Overview"));
const StudentAcademics = lazy(() => import("./pages/Mentors/Students/Academics"));
const StudentAttendance = lazy(() => import("./pages/Mentors/Students/Attendance"));
const StudentInternships = lazy(() => import("./pages/Mentors/Students/Internships"));
const StudentResearch = lazy(() => import("./pages/Mentors/Students/Research"));
const StudentCoCurricular = lazy(() => import("./pages/Mentors/Students/CoCurricular"));
const MentorStudentExtraCurricular = lazy(() => import("./pages/Mentors/Students/ExtraCurricular"));
const StudentDocuments = lazy(() => import("./pages/Mentors/Students/Documents"));
const StudentCertificates = lazy(() => import("./pages/Mentors/Students/Certificates"));
const MentorStudentAwardsAchievements = lazy(() => import("./pages/Mentors/Students/AwardsAchievements"));

/* ========================= ADMIN ========================= */

const AdminDashboard = lazy(() => import("./pages/Admin/Dashboard"));
const AdminMentors = lazy(() => import("./pages/Admin/Mentors"));
const AdminStudents = lazy(() => import("./pages/Admin/Students"));
const AdminNeedsAttention = lazy(() => import("./pages/Admin/NeedsAttention"));
const AdminMentorFollowUp = lazy(() => import("./pages/Admin/MentorFollowUp"));
const AdminReports = lazy(() => import("./pages/Admin/Reports"));
const MentorDetails = lazy(() => import("./pages/Admin/MentorDetails"));

const AdminStudentDetails = lazy(() => import("./pages/Admin/AdminStudentDetails"));
const AdminStudentAcademics = lazy(() => import("./pages/Admin/AdminStudentAcademics"));
const AdminStudentAttendance = lazy(() => import("./pages/Admin/AdminStudentAttendance"));
const AdminStudentInternships = lazy(() => import("./pages/Admin/AdminStudentInternships"));
const AdminStudentResearch = lazy(() => import("./pages/Admin/AdminStudentResearch"));
const AdminStudentCoCurricular = lazy(() => import("./pages/Admin/AdminStudentCoCurricular"));
const AdminStudentDocuments = lazy(() => import("./pages/Admin/AdminStudentDocuments"));
const AdminStudentExtraCurricular = lazy(() => import("./pages/Admin/AdminStudentExtraCurricular"));
const AdminStudentAwardsAchievements = lazy(() => import("./pages/Admin/AdminStudentAwardsAchievements"));
const AdminStudentCertificates = lazy(() => import("./pages/Admin/AdminStudentCertificates"));

const Assignments = lazy(() => import("./pages/Admin/Assignments.jsx"));
const AdminProfile = lazy(() => import("./pages/Admin/Profile"));
const AdminAnnouncements = lazy(() => import("./pages/Admin/Announcements"));

/* ========================= ADMIN PROJECTS ========================= */

const AdminProjects = lazy(() => import("./pages/Admin/Projects/Projects"));
const AdminStudentProjects = lazy(() => import("./pages/Admin/Projects/StudentProjects"));
const AdminProjectDetails = lazy(() => import("./pages/Admin/Projects/ProjectDetails"));

/* ========================= NFA ========================= */

const NFA_APPROVERS = ["DEAN", "ASSISTANT_DIRECTOR", "DIRECTOR"];
const NfaList = lazy(() => import("./pages/Nfa/NfaList"));
const NfaEditor = lazy(() => import("./pages/Nfa/NfaEditor"));
const NfaDetail = lazy(() => import("./pages/Nfa/NfaDetail"));

// Pages load on demand (code splitting); shown while a page chunk loads.
const PageFallback = () => (
  <div className="flex min-h-screen items-center justify-center" role="status" aria-live="polite">
    <div className="h-10 w-10 animate-spin rounded-full border-4 border-blue-200 border-t-blue-600" />
    <span className="sr-only">Loading…</span>
  </div>
);

function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <FontSizeSettings initializerOnly />

      <Suspense fallback={<PageFallback />}>
      <Routes>
        {/* ========================= DEFAULT ========================= */}

        <Route path="/" element={<Navigate to="/login" replace />} />

        {/* ========================= PUBLIC ========================= */}

        <Route path="/about" element={<About />} />
        <Route path="/privacy" element={<PrivacyPolicy />} />

        {/* ========================= AUTH ========================= */}

        <Route
          path="/login"
          element={
            <PublicOnlyRoute>
              <Login />
            </PublicOnlyRoute>
          }
        />
        <Route path="/forgot-password" element={<ForgotPassword />} />

        {/* ========================= CHANGE PASSWORD ========================= */}

        <Route
          element={
            <ProtectedRoute
              allowedRoles={["STUDENT", "MENTOR", "ADMIN", "SYSTEM_ADMIN", ...NFA_APPROVERS]}
              allowPasswordChange={true}
            />
          }
        >
          <Route path="/change-password" element={<ChangePassword />} />
        </Route>

        {/* ========================= GOOGLE CALENDAR ========================= */}

        <Route element={<ProtectedRoute allowedRoles={["STUDENT", "MENTOR"]} />}>
          <Route path="/google-calendar" element={<GoogleCalendarCallback />} />
        </Route>

        {/* ========================= STUDENT ROUTES ========================= */}

        <Route element={<ProtectedRoute allowedRoles={["STUDENT"]} />}>
          <Route path="/student" element={<StudentShell />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<Home />} />
            <Route path="academics" element={<Marks />} />
            <Route path="attendance" element={<Attendance />} />
            <Route path="mentor-meetings" element={<Mentor />} />
            <Route path="projects" element={<Projects />} />
            <Route path="portfolio" element={<Portfolio />} />
            <Route path="profile" element={<Profile />} />
            <Route path="settings" element={<Settings />} />
            {Object.entries(MOVED).map(([from, to]) => (
              <Route key={from} path={from} element={<Navigate to={`/student/${to}`} replace />} />
            ))}
          </Route>
        </Route>

        {/* ========================= NFA ROUTES ========================= */}

        <Route element={<ProtectedRoute allowedRoles={["MENTOR", "ADMIN", "SYSTEM_ADMIN", ...NFA_APPROVERS]} />}>
          <Route path="/nfa" element={<NfaList />} />
          <Route path="/nfa/:id" element={<NfaDetail />} />
        </Route>
        <Route element={<ProtectedRoute allowedRoles={["MENTOR"]} />}>
          <Route path="/nfa/new" element={<NfaEditor />} />
          <Route path="/nfa/:id/edit" element={<NfaEditor />} />
        </Route>

        {/* ========================= MENTOR ROUTES ========================= */}

        <Route element={<ProtectedRoute allowedRoles={["MENTOR"]} />}>
          <Route
            path="/mentor/dashboard"
            element={<Navigate to="/mentor/students" replace />}
          />

          {/* Mentor Students */}

          <Route path="/mentor/students" element={<MentorStudents />} />

          {/* Individual Student Pages */}

          <Route
            path="/mentor/students/:id/overview"
            element={<StudentOverview />}
          />

          <Route
            path="/mentor/students/:id/academics"
            element={<StudentAcademics />}
          />

          <Route
            path="/mentor/students/:id/attendance"
            element={<StudentAttendance />}
          />

          <Route
            path="/mentor/students/:id/internships"
            element={<StudentInternships />}
          />

          <Route
            path="/mentor/students/:id/research"
            element={<StudentResearch />}
          />

          <Route
            path="/mentor/students/:id/co-curricular"
            element={<StudentCoCurricular />}
          />

          <Route
            path="/mentor/students/:id/extra-curricular"
            element={<MentorStudentExtraCurricular />}
          />

          <Route
            path="/mentor/students/:id/documents"
            element={<StudentDocuments />}
          />

          <Route
            path="/mentor/students/:id/certificates"
            element={<StudentCertificates />}
          />

          <Route
            path="/mentor/students/:id/awards-achievements"
            element={<MentorStudentAwardsAchievements />}
          />

          {/* Mentor Projects */}

          <Route path="/mentor/projects" element={<MentorProjects />} />

          <Route
            path="/mentor/projects/:studentId"
            element={<MentorStudentProjects />}
          />

          {/* Meetings */}

          <Route path="/mentor/meetings" element={<MentorMeetings />} />

          {/* Mentor Profile */}

          <Route path="/mentor/profile" element={<MentorProfile />} />
        </Route>

        {/* ========================= ADMIN ROUTES ========================= */}

        <Route
          element={<ProtectedRoute allowedRoles={["ADMIN", "SYSTEM_ADMIN"]} />}
        >
          <Route path="/admin/dashboard" element={<AdminDashboard />} />

          <Route path="/admin/mentors" element={<AdminMentors />} />

          {/* Follow-up and reports */}

          <Route path="/admin/needs-attention" element={<AdminNeedsAttention />} />

          <Route path="/admin/mentor-follow-up" element={<AdminMentorFollowUp />} />

          <Route path="/admin/reports" element={<AdminReports />} />

          {/* Admin Students Directory */}

          <Route path="/admin/students" element={<AdminStudents />} />

          {/* Mentor Details */}

          <Route path="/admin/mentor/:mentorId" element={<MentorDetails />} />

          {/* Admin Student Pages — Mentor-Specific Routes */}

          <Route
            path="/admin/mentor/:mentorId/student/:studentId/overview"
            element={<AdminStudentDetails />}
          />

          <Route
            path="/admin/mentor/:mentorId/student/:studentId/academics"
            element={<AdminStudentAcademics />}
          />

          <Route
            path="/admin/mentor/:mentorId/student/:studentId/attendance"
            element={<AdminStudentAttendance />}
          />

          <Route
            path="/admin/mentor/:mentorId/student/:studentId/internships"
            element={<AdminStudentInternships />}
          />

          <Route
            path="/admin/mentor/:mentorId/student/:studentId/research"
            element={<AdminStudentResearch />}
          />

          <Route
            path="/admin/mentor/:mentorId/student/:studentId/co-curricular"
            element={<AdminStudentCoCurricular />}
          />

          <Route
            path="/admin/mentor/:mentorId/student/:studentId/documents"
            element={<AdminStudentDocuments />}
          />

          <Route
            path="/admin/mentor/:mentorId/student/:studentId/certificates"
            element={<AdminStudentCertificates />}
          />

          {/* Admin Student Extra-Curricular — Requested Route */}

          <Route
            path="/admin/mentor/students/:id/extra-curricular"
            element={<AdminStudentExtraCurricular />}
          />

          {/* Admin Student Awards & Achievements — Requested Route */}

          <Route
            path="/admin/mentor/students/:id/awards-achievements"
            element={<AdminStudentAwardsAchievements />}
          />

          {/* Admin Student Overview — Direct Access */}

          <Route
            path="/admin/overview/students/:id"
            element={<StudentOverview />}
          />

          {/* Admin Student Academics — Direct Access */}

          <Route
            path="/admin/overview/students/:id/academics"
            element={<AdminStudentAcademics />}
          />

          {/* Admin Student Attendance — Direct Access */}

          <Route
            path="/admin/overview/students/:id/attendance"
            element={<AdminStudentAttendance />}
          />

          {/* Admin Student Internships — Direct Access */}

          <Route
            path="/admin/overview/students/:id/internships"
            element={<AdminStudentInternships />}
          />

          {/* Admin Student Research — Direct Access */}

          <Route
            path="/admin/overview/students/:id/research"
            element={<AdminStudentResearch />}
          />

          {/* Admin Student Co-Curricular — Direct Access */}

          <Route
            path="/admin/overview/students/:id/co-curricular"
            element={<AdminStudentCoCurricular />}
          />

          {/* Admin Student Extra-Curricular — Direct Access */}

          <Route
            path="/admin/overview/students/:id/extra-curricular"
            element={<AdminStudentExtraCurricular />}
          />

          {/* Admin Student Awards & Achievements — Direct Access */}

          <Route
            path="/admin/overview/students/:id/awards-achievements"
            element={<AdminStudentAwardsAchievements />}
          />

          {/* Admin Student Documents — Direct Access */}

          <Route
            path="/admin/overview/students/:id/documents"
            element={<AdminStudentDocuments />}
          />

          {/* Admin Student Certificates — Direct Access */}

          <Route
            path="/admin/overview/students/:id/certificates"
            element={<AdminStudentCertificates />}
          />

          {/* Assignments */}

          <Route path="/admin/assignments" element={<Assignments />} />

          {/* Announcements */}

          <Route path="/admin/announcements" element={<AdminAnnouncements />} />

          {/* ========================= ADMIN PROJECTS ========================= */}

          <Route
            path="/admin/projects"
            element={
              <AdminProjectsLayout>
                <AdminProjects />
              </AdminProjectsLayout>
            }
          />

          <Route
            path="/admin/projects/:studentId"
            element={
              <AdminProjectsLayout>
                <AdminStudentProjects />
              </AdminProjectsLayout>
            }
          />

          <Route
            path="/admin/projects/:studentId/:projectId"
            element={
              <AdminProjectsLayout>
                <AdminProjectDetails />
              </AdminProjectsLayout>
            }
          />

          {/* Admin Profile */}

          <Route path="/admin/admin-profile" element={<AdminProfile />} />
        </Route>

        {/* ========================= 404 ========================= */}

        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
