import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, FileText, LoaderCircle, LogOut, Search, Settings, UserRound, X } from "lucide-react";

import defaultProfile from "../../assets/profile.jpg";
import logo from "../../assets/logo.png";
import api from "../../api/axios";
import { logout } from "../../api/auth.api";
import { getDocumentsDashboard } from "../../api/document.api";
import authStorage from "../../utils/storage";
import HeaderProgressPill from "../common/HeaderProgressPill";
import ThemeToggle from "../common/ThemeToggle";
import { STUDENT_PAGES } from "./studentNav";

// ==========================================================
// HELPERS
// ==========================================================

const normalize = (value) =>
  String(value ?? "").toLowerCase().replace(/[_-]+/g, " ").trim();

const formatRole = (role) =>
  typeof role === "string" && role
    ? normalize(role).replace(/\b\w/g, (character) => character.toUpperCase())
    : "Student";

const NAME_KEYS = ["data", "student", "profile", "studentProfile", "students", "user", "account", "result"];

const getFullName = (data, depth = 0) => {
  if (!data || typeof data !== "object" || depth > 5) return "";
  if (typeof data.fullName === "string" && data.fullName.trim()) return data.fullName.trim();
  for (const key of NAME_KEYS) {
    const result = getFullName(data[key], depth + 1);
    if (result) return result;
  }
  return "";
};

const getProfileImage = (data) =>
  data?.profileImage ||
  data?.profilePicture ||
  data?.student?.profileImage ||
  data?.profile?.profileImage ||
  "";

const getDocumentCategory = (document) =>
  document?.category || document?.documentCategory || "";

const CATEGORY_ROUTES = {
  certificates: "/student/certificates",
  awards: "/student/awards",
  "awards achievements": "/student/awards",
  research: "/student/research",
  "co curricular": "/student/co-curricular",
  "extra curricular": "/student/extra-curricular",
  internships: "/student/internships",
  academics: "/student/academics",
};

const getDocumentRoute = (document) =>
  CATEGORY_ROUTES[normalize(getDocumentCategory(document))] || "/student/documents";

const unwrapResponse = (response) =>
  response?.data?.data ?? response?.data ?? response ?? null;

const readStoredUser = () => {
  try {
    return JSON.parse(authStorage.getItem("user") || "{}") || {};
  } catch (error) {
    console.error("Unable to read stored user:", error);
    return {};
  }
};

const ICON_BUTTON =
  "flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg";
const POPOVER = "z-50 rounded-2xl border border-line bg-surface shadow-[var(--student-pop)]";
const MENU_ITEM =
  "flex w-full items-center gap-3 rounded-[10px] px-3 py-2.5 text-left text-sm text-fg transition-colors hover:bg-surface-2";

// ==========================================================
// HEADER
// ==========================================================

const Header = () => {
  const navigate = useNavigate();
  const searchRef = useRef(null);
  const searchContainerRef = useRef(null);
  const notificationsRef = useRef(null);
  const profileRef = useRef(null);

  const [user, setUser] = useState(readStoredUser);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileLoading, setProfileLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [documents, setDocuments] = useState([]);

  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);

  // ---------------------------------------------------------- profile

  const loadStudentProfile = useCallback(async () => {
    const storedUser = readStoredUser();
    try {
      const payload = unwrapResponse(await api.get("/mentee/profile/personal/"));
      if (payload && typeof payload === "object") {
        const profile = payload.student || payload.profile || payload;
        const updatedUser = {
          ...storedUser,
          ...profile,
          fullName: profile.fullName || storedUser.fullName || "",
          profileImage: profile.profileImage ?? storedUser.profileImage ?? null,
        };
        setUser(updatedUser);
        authStorage.setItem("user", JSON.stringify(updatedUser));
      }
    } catch (error) {
      if (![404, 405].includes(error.response?.status)) {
        console.warn("Unable to fetch personal profile:", error.response?.data?.message || error.message);
      }
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStudentProfile();

    const onProfileUpdated = (event) => {
      const updatedImage = event?.detail?.profileImage;
      if (updatedImage !== undefined) {
        const nextUser = { ...readStoredUser(), profileImage: updatedImage || null };
        setUser((previous) => ({ ...previous, ...nextUser }));
        authStorage.setItem("user", JSON.stringify(nextUser));
      }
      loadStudentProfile();
    };

    window.addEventListener("student-profile-updated", onProfileUpdated);
    return () => window.removeEventListener("student-profile-updated", onProfileUpdated);
  }, [loadStudentProfile]);

  // ---------------------------------------------------------- search data

  const loadDocuments = useCallback(async () => {
    setSearchLoading(true);
    setSearchError("");
    try {
      const result = await getDocumentsDashboard();
      const payload = result?.data ?? result;
      const list = [payload, payload?.documents, payload?.data?.documents].find(Array.isArray);
      setDocuments(list || []);
    } catch (error) {
      console.error("Unable to load documents:", error);
      setSearchError(
        error.response?.data?.message || "Unable to load your documents. Please try again.",
      );
    } finally {
      setSearchLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  // ---------------------------------------------------------- open / close

  const closeSearch = () => {
    setSearchOpen(false);
    setMobileSearchOpen(false);
  };

  useEffect(() => {
    const onOutsideClick = ({ target }) => {
      if (!searchContainerRef.current?.contains(target)) closeSearch();
      if (!notificationsRef.current?.contains(target)) setNotificationsOpen(false);
      if (!profileRef.current?.contains(target)) setProfileOpen(false);
    };
    const onEscape = (event) => {
      if (event.key !== "Escape") return;
      closeSearch();
      searchRef.current?.blur();
      setProfileOpen(false);
      setNotificationsOpen(false);
    };

    document.addEventListener("mousedown", onOutsideClick);
    document.addEventListener("keydown", onEscape);
    return () => {
      document.removeEventListener("mousedown", onOutsideClick);
      document.removeEventListener("keydown", onEscape);
    };
  }, []);

  // ---------------------------------------------------------- notifications

  const loadNotifications = async () => {
    setNotificationsLoading(true);
    try {
      const payload = unwrapResponse(await api.get("/announcements"));
      const list = [payload, payload?.items].find(Array.isArray) || [];
      setNotifications(list.slice(0, 6));
    } catch {
      setNotifications([]);
    } finally {
      setNotificationsLoading(false);
    }
  };

  const toggleNotifications = () => {
    setProfileOpen(false);
    closeSearch();
    if (!notificationsOpen) loadNotifications();
    setNotificationsOpen(!notificationsOpen);
  };

  // ---------------------------------------------------------- search results

  const query = normalize(searchTerm);

  const filteredPages = useMemo(
    () =>
      query
        ? STUDENT_PAGES.filter((item) =>
            normalize(`${item.title} ${item.keywords} ${item.path}`).includes(query),
          ).slice(0, 5)
        : [],
    [query],
  );

  const filteredDocuments = useMemo(
    () =>
      query
        ? documents
            .filter((document) =>
              normalize(
                [document.documentName, document.fileName, document.description, document.category, document.fileType]
                  .filter(Boolean)
                  .join(" "),
              ).includes(query),
            )
            .slice(0, 6)
        : [],
    [documents, query],
  );

  const openResult = (path, options) => {
    closeSearch();
    setSearchTerm("");
    navigate(path, options);
  };

  const openDocument = (document) =>
    openResult(getDocumentRoute(document), { state: { selectedDocumentId: document.id } });

  const goTo = (path) => {
    setProfileOpen(false);
    navigate(path);
  };

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
    } catch (error) {
      console.error("Logout request failed:", error.response?.data?.message || error.message);
    } finally {
      authStorage.clear();
      sessionStorage.clear();
      navigate("/login", { replace: true });
    }
  };

  const displayName = getFullName(user) || (profileLoading ? "Loading profile..." : "Student");

  return (
    <header
      data-student-header
      className={`sticky top-0 flex h-16 w-full shrink-0 items-center gap-1 border-b border-line bg-bg px-3 sm:gap-2 sm:px-6 lg:px-8 ${
        mobileSearchOpen ? "z-[60]" : "z-40"
      }`}
    >
      {/* SEARCH */}
      <div ref={searchContainerRef} className="flex min-w-0 flex-1 items-center md:relative">
        <img
          src={logo}
          alt="CHRIST University"
          draggable={false}
          className="student-uni-logo h-9 w-auto min-w-0 max-w-[120px] object-contain object-left max-[359px]:hidden md:hidden"
        />
        <button
          type="button"
          aria-label="Open search"
          onClick={() => {
            setMobileSearchOpen(true);
            setSearchOpen(true);
            window.setTimeout(() => searchRef.current?.focus(), 0);
          }}
          className={`${ICON_BUTTON} ml-auto md:hidden`}
        >
          <Search size={19} />
        </button>

        <div
          className={
            mobileSearchOpen
              ? "fixed inset-x-0 top-0 z-50 flex h-16 items-center gap-2 border-b border-line bg-surface px-3 md:static md:h-auto md:w-full md:max-w-sm md:border-0 md:bg-transparent md:px-0"
              : "hidden w-full max-w-sm md:block"
          }
        >
          <div className="relative flex-1">
            <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle" />
            <input
              ref={searchRef}
              type="search"
              value={searchTerm}
              placeholder="Search pages and documents"
              aria-label="Search student pages and documents"
              onFocus={() => setSearchOpen(true)}
              onChange={(event) => {
                setSearchTerm(event.target.value);
                setSearchOpen(true);
              }}
              onKeyDown={(event) => {
                if (event.key !== "Enter") return;
                if (filteredPages[0]) openResult(filteredPages[0].path);
                else if (filteredDocuments[0]) openDocument(filteredDocuments[0]);
              }}
              className="h-10 w-full rounded-[10px] border border-line bg-surface pl-9 pr-9 text-sm text-fg outline-none transition-colors placeholder:text-fg-subtle focus:border-accent [&::-webkit-search-cancel-button]:hidden"
            />
            {searchTerm && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setSearchTerm("");
                  searchRef.current?.focus();
                }}
                className="absolute right-0 top-1/2 flex w-9 -translate-y-1/2 items-center justify-center text-fg-subtle hover:text-fg"
              >
                <X size={15} />
              </button>
            )}
          </div>
          {mobileSearchOpen && (
            <button type="button" onClick={closeSearch} className="px-2 text-sm font-medium text-accent md:hidden">
              Cancel
            </button>
          )}
        </div>

        {searchOpen && query && (
          <div
            id="student-header-search-results"
            className={`${POPOVER} fixed inset-x-3 top-[68px] max-h-[min(72vh,520px)] overflow-y-auto p-2 md:absolute md:inset-x-auto md:left-0 md:top-12 md:w-[420px]`}
          >
            {filteredPages.map(({ path, title, icon: Icon }) => (
              <button key={path} type="button" onClick={() => openResult(path)} className={MENU_ITEM}>
                <Icon size={17} className="shrink-0 text-fg-subtle" />
                <span className="truncate">{title}</span>
              </button>
            ))}

            {searchLoading ? (
              <p className="flex items-center gap-2 px-3 py-3 text-sm text-fg-muted">
                <LoaderCircle size={16} className="animate-spin" /> Loading your documents...
              </p>
            ) : (
              filteredDocuments.map((document, index) => (
                <button
                  key={document.id || `${document.documentName}-${index}`}
                  type="button"
                  onClick={() => openDocument(document)}
                  className={MENU_ITEM}
                >
                  <FileText size={17} className="shrink-0 text-fg-subtle" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">
                      {document.documentName || document.fileName || "Untitled document"}
                    </span>
                    <span className="block truncate text-xs capitalize text-fg-subtle">
                      {normalize(getDocumentCategory(document) || "Document")}
                    </span>
                  </span>
                </button>
              ))
            )}

            {searchError && (
              <div className="px-3 py-2 text-xs text-amber-700">
                {searchError}{" "}
                <button type="button" onClick={loadDocuments} className="font-semibold text-accent hover:underline">
                  Retry
                </button>
              </div>
            )}

            {!searchLoading && !filteredPages.length && !filteredDocuments.length && (
              <p className="px-3 py-6 text-center text-sm text-fg-muted">
                Nothing matches “{searchTerm.trim()}”. Try a page or document name.
              </p>
            )}
          </div>
        )}
      </div>

      <HeaderProgressPill />
      <ThemeToggle className="h-11! w-11! shrink-0 rounded-[10px]!" />

      {/* NOTIFICATIONS */}
      <div ref={notificationsRef} className="relative shrink-0">
        <button
          type="button"
          aria-label="Notifications"
          title="Notifications"
          aria-expanded={notificationsOpen}
          onClick={toggleNotifications}
          className={ICON_BUTTON}
        >
          <Bell size={19} />
        </button>

        {notificationsOpen && (
          <div
            className={`${POPOVER} fixed inset-x-3 top-[68px] max-h-[70vh] overflow-y-auto p-2 sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-80`}
          >
            <p className="px-3 pb-1 pt-2 text-sm font-semibold text-fg">Notifications</p>
            {notificationsLoading ? (
              <p className="flex items-center gap-2 px-3 py-4 text-sm text-fg-muted">
                <LoaderCircle size={16} className="animate-spin" /> Loading notifications...
              </p>
            ) : notifications.length === 0 ? (
              <p className="px-3 py-4 text-sm text-fg-muted">
                No new notifications. Announcements will appear here.
              </p>
            ) : (
              notifications.map((item, index) => (
                <div key={item.id || index} className="px-3 py-2.5">
                  <p className="text-sm font-medium text-fg">{item.title || item.subject || "Announcement"}</p>
                  <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-fg-muted">
                    {item.message || item.content || item.description}
                  </p>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* PROFILE */}
      <div ref={profileRef} className="relative shrink-0">
        <button
          type="button"
          aria-label="Open student profile menu"
          aria-expanded={profileOpen}
          onClick={() => {
            setNotificationsOpen(false);
            closeSearch();
            setProfileOpen(!profileOpen);
          }}
          className="flex h-11 w-11 items-center justify-center rounded-full"
        >
          <img
            src={getProfileImage(user) || defaultProfile}
            alt=""
            onError={(event) => {
              event.currentTarget.onerror = null;
              event.currentTarget.src = defaultProfile;
            }}
            className="h-9 w-9 rounded-full object-cover"
          />
        </button>

        {profileOpen && (
          <div className={`${POPOVER} absolute right-0 top-12 w-64 max-w-[calc(100vw-1.5rem)] p-2`}>
            <div className="px-3 pb-3 pt-2">
              <p className="truncate text-sm font-semibold text-fg">{displayName}</p>
              <p className="mt-0.5 truncate text-xs text-fg-muted">{formatRole(user?.role)}</p>
              {user?.email && <p className="mt-0.5 truncate text-xs text-fg-muted">{user.email}</p>}
            </div>
            <button type="button" onClick={() => goTo("/student/profile")} className={MENU_ITEM}>
              <UserRound size={17} className="text-fg-subtle" /> My profile
            </button>
            <button type="button" onClick={() => goTo("/student/settings")} className={MENU_ITEM}>
              <Settings size={17} className="text-fg-subtle" /> Settings
            </button>
            <button type="button" disabled={loggingOut} onClick={handleLogout} className={`${MENU_ITEM} disabled:opacity-60`}>
              <LogOut size={17} className="text-fg-subtle" /> {loggingOut ? "Logging out..." : "Log out"}
            </button>
          </div>
        )}
      </div>

      <img
        src={logo}
        alt="CHRIST University"
        draggable={false}
        className="student-uni-logo ml-2 hidden h-11 w-auto max-w-[130px] shrink-0 object-contain md:block"
      />
    </header>
  );
};

export default Header;
