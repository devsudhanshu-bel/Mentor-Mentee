import MentorSidebar from "../../components/layouts/MentorSidebar";
import MentorHeader from "../../components/layouts/MentorHeader";
import DiscussionDrawer from "../../components/Mentors/Discussion/DiscussionDrawer";

/** Full-page, two-pane chat (the floating drawer stays on Meetings). */
const Discussions = () => (
  <div className="min-h-screen w-full min-w-0 overflow-x-hidden bg-bg">
    <MentorSidebar />
    <div className="min-h-screen min-w-0 w-full lg:ml-[var(--sidebar-w)] lg:w-[calc(100%-var(--sidebar-w))]">
      <MentorHeader />
      <main className="mx-auto w-full max-w-[1400px] p-4 lg:p-8">
        <DiscussionDrawer isOpen variant="page" setIsDiscussionOpen={() => {}} />
      </main>
    </div>
  </div>
);

export default Discussions;
