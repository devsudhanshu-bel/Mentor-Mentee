import { useEffect, useState } from "react";

import MentorSidebar from "../../components/layouts/MentorSidebar";
import MentorHeader from "../../components/layouts/MentorHeader";

import MentorProfileCard from "../../components/Mentors/Profile/MentorProfileCard";
import MentoringOverview from "../../components/Mentors/Profile/MentoringOverview";
import ProfessionalInformation from "../../components/Mentors/Profile/ProfessionalInformation";
import AboutMe from "../../components/Mentors/Profile/AboutMe";
import SocialLinks from "../../components/Mentors/Profile/SocialLinks";
import AccountPreferences from "../../components/Mentors/Profile/AccountPreferences";
import MentoringExpertise from "../../components/Mentors/Profile/MentoringExpertise";
import FontSizeSettings from "../../components/common/FontSizeSettings";
import { useTheme } from "../../utils/theme";

const PROFILE_SECTIONS = [
  ["overview", "Overview"],
  ["professional", "Professional"],
  ["about", "About"],
  ["social", "Social links"],
  ["expertise", "Expertise"],
  ["preferences", "Preferences"],
];

import EditProfileModal from "../../components/Mentors/Profile/EditProfile/EditProfileModal";

import {
  getMentorProfile,
  updateMentorProfile,
} from "../../api/profile.api";

const Profile = () => {
  const { preference: themePreference, setPreference: setThemePreference } = useTheme();

  const [loading, setLoading] = useState(true);

  // Highlight the section currently in view in the sticky menu.
  const [activeSection, setActiveSection] = useState("overview");
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveSection(visible[0].target.id);
      },
      { rootMargin: "-115px 0px -55% 0px" }
    );
    const timer = setTimeout(() => {
      PROFILE_SECTIONS.forEach(([id]) => {
        const element = document.getElementById(id);
        if (element) observer.observe(element);
      });
    }, 300);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, [loading]);
  const [mentor, setMentor] = useState(null);


  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  /* ==========================================================
     FETCH PROFILE
  ========================================================== */

  const fetchProfile = async () => {
    try {
      setLoading(true);

      const response = await getMentorProfile();


      if (
        response?.profileExists &&
        response?.profile
      ) {
        setMentor(response.profile);
      } else {
        setMentor(null);
      }
    } catch (error) {
      console.error(
        "Failed to fetch mentor profile:",
        error
      );

      setMentor(null);
    } finally {
      setLoading(false);
    }
  };

  /* ==========================================================
     INITIAL LOAD
  ========================================================== */

  useEffect(() => {
    fetchProfile();
  }, []);

  /* ==========================================================
     SAVE MENTOR PROFILE
  ==========================================================
  
     This is the shared save handler for all editable
     profile cards.
  
     Currently connected to:
  
     - ProfessionalInformation
     - AboutMe
     - SocialLinks
  
     Later it can also be connected to:
  
     - MentorProfileCard
     - AccountPreferences
     - MentoringExpertise
  
     Backend endpoint:
  
     PUT /api/mentor/profile
  
  ========================================================== */

  const handleProfileSave = async (updatedData) => {
    try {

      /*
       * Send the updated fields to the backend.
       */

      const response = await updateMentorProfile(
        updatedData
      );


      /*
       * Backend returns:
       *
       * {
       *   profileExists: true,
       *   profile: {...}
       * }
       *
       * Replace local mentor state with the
       * fresh profile returned from the database.
       */

      if (
        response?.profileExists &&
        response?.profile
      ) {
        setMentor(response.profile);
      } else {
        /*
         * Fallback:
         *
         * If the update response doesn't contain
         * the expected profile, fetch it again.
         */

        await fetchProfile();
      }

      /*
       * Return the response to the component
       * that triggered the save.
       */

      return response;
    } catch (error) {
      console.error(
        "Failed to update mentor profile:",
        error
      );

      /*
       * Re-throw the error.
       *
       * This is important because the child component
       * needs to know that the save failed.
       */

      throw error;
    }
  };

  /* ==========================================================
     LOADING
  ========================================================== */

  /* ==========================================================
     RENDER
  ========================================================== */

  return (
    <>
      <div className="min-h-screen w-full min-w-0 overflow-x-clip bg-bg">

        {/* ====================================================
            SIDEBAR
        ==================================================== */}

        <MentorSidebar />

        {/* ====================================================
            MAIN CONTENT
        ==================================================== */}

        <div className="ml-0 min-h-screen w-full min-w-0 lg:ml-[var(--sidebar-w)] lg:w-[calc(100%-var(--sidebar-w))]">

          {/* ==================================================
              HEADER
          ================================================== */}

          <MentorHeader />

          {/* ==================================================
              PAGE CONTENT
          ================================================== */}

          <main className="mx-auto w-full min-w-0 max-w-[1400px] space-y-5 p-4 sm:p-6 lg:p-8">
            {loading ? (
              <div className="flex min-h-[60vh] items-center justify-center">
                <p className="text-slate-500">Loading profile...</p>
              </div>
            ) : (
              <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-fg-muted">View and manage your professional profile and preferences.</p>
              <button type="button" onClick={() => setIsEditModalOpen(true)} className="rounded-lg bg-accent-solid px-4 py-2 text-sm font-semibold text-white hover:bg-accent-solid-hover">
                Edit profile
              </button>
            </div>

            <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-[200px_minmax(0,1fr)]">
              {/* Sticky section menu */}
              <nav aria-label="Profile sections" className="hidden lg:block">
                <ul className="sticky top-28 space-y-0.5 border-l border-line">
                  {PROFILE_SECTIONS.map(([id, label]) => (
                    <li key={id}>
                      <a
                        href={`#${id}`}
                        aria-current={activeSection === id ? "true" : undefined}
                        className={`-ml-px block border-l-2 py-1.5 pl-4 text-sm transition-colors ${
                          activeSection === id ? "border-gold font-semibold text-accent" : "border-transparent text-fg-muted hover:border-line hover:text-fg"
                        }`}
                      >
                        {label}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>

              <div className="min-w-0 space-y-6">
                <section id="overview" className="grid min-w-0 scroll-mt-28 grid-cols-1 gap-4 xl:grid-cols-12">
                  <div className="min-w-0 xl:col-span-5"><MentorProfileCard mentor={mentor} /></div>
                  <div className="min-w-0 xl:col-span-7"><MentoringOverview mentor={mentor} /></div>
                </section>
                <section id="professional" className="scroll-mt-28"><ProfessionalInformation mentor={mentor} onSave={handleProfileSave} /></section>
                <section id="about" className="scroll-mt-28"><AboutMe mentor={mentor} onSave={handleProfileSave} /></section>
                <section id="social" className="scroll-mt-28"><SocialLinks mentor={mentor} onSave={handleProfileSave} /></section>
                <section id="expertise" className="scroll-mt-28"><MentoringExpertise mentor={mentor} /></section>

                <section id="preferences" className="scroll-mt-28 space-y-4 rounded-xl border border-line bg-surface p-5">
                  <h2 className="text-base font-semibold text-fg">Preferences</h2>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-medium text-fg">Theme</h3>
                      <p className="text-xs text-fg-muted">Light, dark, or follow your device.</p>
                    </div>
                    <div className="inline-flex rounded-lg border border-line p-0.5" role="radiogroup" aria-label="Theme">
                      {[["light", "Light"], ["dark", "Dark"], ["system", "System"]].map(([value, label]) => (
                        <button key={value} type="button" role="radio" aria-checked={themePreference === value} onClick={() => setThemePreference(value)}
                          className={`rounded-md px-3 py-1.5 text-sm font-medium ${themePreference === value ? "bg-accent-soft text-accent" : "text-fg-muted hover:text-fg"}`}>
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                    <div>
                      <h3 className="text-sm font-medium text-fg">Font size</h3>
                      <p className="text-xs text-fg-muted">Choose your preferred text size across the portal.</p>
                    </div>
                    <FontSizeSettings />
                  </div>
                  <div className="border-t border-line pt-4"><AccountPreferences mentor={mentor} /></div>
                </section>
              </div>
            </div>
              </>
            )}
          </main>

        </div>

      </div>

      {/* ======================================================
          EDIT PROFILE MODAL
      ====================================================== */}

      <EditProfileModal
        open={isEditModalOpen}
        onClose={() =>
          setIsEditModalOpen(false)
        }
        mentor={mentor}
        fetchProfile={fetchProfile}
      />

    </>
  );
};

export default Profile;