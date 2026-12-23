import { useEffect, useMemo, useRef, useState } from "react";
import {
  Search,
  ChevronDown,
  UserRound,
  LogOut,
  LoaderCircle,
  X,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

import profileFallback from "../../assets/profile.jpg";
import logo from "../../assets/logo.png";
import { getAdminProfile } from "../../api/profile.api";

import authStorage from "../../utils/storage";
import { logout } from "../../api/auth.api";
import { searchAdmin } from "../../api/adminInsights.api";
import { buildSearchGroups } from "../../utils/adminSearchGroups";
import AdminSearchResults from "./AdminSearchResults";

const AdminHeader = () => {
  const navigate = useNavigate();
  const searchRef = useRef(null);
  const searchContainerRef = useRef(null);

  const [admin, setAdmin] = useState(null);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  // Last finished search: { query, results, error }.
  const [searchResult, setSearchResult] = useState(null);
  const [profileLoading, setProfileLoading] = useState(true);

  // --------------------------------------------------
  // FETCH ADMIN PROFILE
  // GET /api/admin/profile
  // --------------------------------------------------

  useEffect(() => {
    let cancelled = false;

    const loadAdminProfile = async () => {
      try {
        const result = await getAdminProfile();
        const profile = result?.profile;

        if (cancelled) return;

        if (profile && typeof profile === "object") {
          setAdmin(profile);
        }
      } catch (error) {
        console.error(
          "Unable to fetch admin profile:",
          error.response?.data?.message || error.message
        );
      } finally {
        if (!cancelled) {
          setProfileLoading(false);
        }
      }
    };

    loadAdminProfile();

    return () => {
      cancelled = true;
    };
  }, []);

  // --------------------------------------------------
  // CLOSE SEARCH AND PROFILE MENU
  // --------------------------------------------------

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(event.target)
      ) {
        setSearchOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setSearchOpen(false);
        setProfileMenuOpen(false);
        searchRef.current?.blur();
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  // --------------------------------------------------
  // PROFILE DISPLAY
  // --------------------------------------------------

  const storedUser = (() => {
    try {
      return JSON.parse(authStorage.getItem("user") || "{}");
    } catch {
      return {};
    }
  })();

  const fullName =
    admin?.fullName ||
    admin?.username ||
    admin?.email ||
    storedUser?.fullName ||
    storedUser?.username ||
    "Administrator";

  const designation =
    admin?.designation ||
    (admin?.role === "SYSTEM_ADMIN"
      ? "System Administrator"
      : "Administrator");

  const profileImage =
    admin?.profileImage ||
    profileFallback;


  // --------------------------------------------------
  // SEARCH
  // GET /api/admin/insights/search
  // --------------------------------------------------

  const normalizedQuery = searchTerm.trim();

  useEffect(() => {
    if (normalizedQuery.length < 2) return undefined;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const results = await searchAdmin(normalizedQuery, controller.signal);
        setSearchResult({ query: normalizedQuery, results, error: "" });
      } catch {
        if (controller.signal.aborted) return;
        setSearchResult({
          query: normalizedQuery,
          results: null,
          error: "Search isn't available right now. Please try again.",
        });
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [normalizedQuery]);

  // Results for an earlier query are never shown against the current text.
  const searching = searchResult?.query !== normalizedQuery;
  const searchError = searching ? "" : searchResult.error;
  const searchGroups = useMemo(
    () => (searching ? [] : buildSearchGroups(searchResult.results ?? {})),
    [searching, searchResult],
  );

  const openResult = (path) => {
    setSearchTerm("");
    setSearchOpen(false);
    navigate(path);
  };

  const handleSearchSubmit = (event) => {
    event.preventDefault();

    if (!normalizedQuery) return;

    // Enter opens the first result.
    const first = searchGroups[0]?.items[0];
    if (first) openResult(first.to);
    else setSearchOpen(true);
  };

  const clearSearch = () => {
    setSearchTerm("");
    setSearchOpen(false);
    searchRef.current?.focus();
  };

  // --------------------------------------------------
  // NAVIGATION
  // --------------------------------------------------

  const handleProfile = () => {
    setProfileMenuOpen(false);
    navigate("/admin/admin-profile");
  };

  const handleLogout = async () => {
    setProfileMenuOpen(false);

    await logout();

    navigate("/login", { replace: true });
  };

  // --------------------------------------------------
  // RENDER
  // --------------------------------------------------

  return (
    <header className="sticky top-0 z-40 flex h-20 items-center justify-between gap-3 border-b border-slate-200 bg-white py-0 pl-[72px] pr-4 sm:h-24 sm:pr-5 lg:h-28 lg:px-8">
      {/* SEARCH */}
      <div
        ref={searchContainerRef}
        className="relative min-w-0 flex-1"
      >
        <form
          onSubmit={handleSearchSubmit}
          className="relative max-w-xl"
        >
          <Search
            size={18}
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
          />

          <input
            ref={searchRef}
            type="search"
            value={searchTerm}
            placeholder="Search mentors, students, meetings..."
            aria-label="Search mentors, students, and meetings"
            autoComplete="off"
            onFocus={() => setSearchOpen(true)}
            onChange={(event) => {
              setSearchTerm(event.target.value);
              setSearchOpen(true);
            }}
            className="h-11 w-full [&::-webkit-search-cancel-button]:hidden rounded-full border border-slate-200 bg-slate-50 pl-11 pr-11 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100"
          />

          {searchTerm && (
            <button
              type="button"
              onClick={clearSearch}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            >
              <X size={15} />
            </button>
          )}
        </form>

        {searchOpen && normalizedQuery && (
          <AdminSearchResults
            query={normalizedQuery}
            groups={searchGroups}
            loading={searching}
            error={searchError}
            onSelect={openResult}
          />
        )}
      </div>

      {/* PROFILE */}
      <div className="ml-2 flex shrink-0 items-center sm:ml-4">
        {/* ADMIN PROFILE DROPDOWN */}
        <div className="relative hidden">
          <button
            type="button"
            aria-label="Open admin profile menu"
            aria-expanded={profileMenuOpen}
            onClick={() =>
              setProfileMenuOpen((previous) => !previous)
            }
            className="flex items-center gap-2 rounded-xl px-1.5 py-2 transition hover:bg-slate-100 sm:gap-3 sm:px-2"
          >
            <div className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-white bg-blue-50 text-xs font-semibold text-blue-700 shadow-sm sm:h-11 sm:w-11">
              {profileLoading && !admin ? (
                <LoaderCircle size={18} className="animate-spin" />
              ) : (
                <img
                  src={profileImage}
                  alt={fullName}
                  onError={(event) => {
                    event.currentTarget.onerror = null;
                    event.currentTarget.src = profileFallback;
                  }}
                  className="h-full w-full object-cover"
                />
              )}
            </div>

            <div className="hidden min-w-0 text-left sm:block">
              <h3 className="max-w-44 truncate text-sm font-semibold text-slate-800">
                {fullName}
              </h3>

              <p className="max-w-44 truncate text-xs text-slate-500">
                {designation}
              </p>
            </div>

            <ChevronDown
              size={17}
              className={`hidden text-slate-500 transition-transform sm:block ${
                profileMenuOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {profileMenuOpen && (
            <>
              <button
                type="button"
                aria-label="Close profile menu"
                className="fixed inset-0 z-40 cursor-default"
                onClick={() => setProfileMenuOpen(false)}
              />

              <div className="absolute right-0 top-full z-50 mt-2 w-60 overflow-hidden rounded-xl border border-slate-200 bg-white py-2 shadow-xl">
                <div className="border-b border-slate-100 px-4 py-3">
                  <p className="truncate text-sm font-semibold text-slate-800">
                    {fullName}
                  </p>

                  <p className="mt-1 truncate text-xs text-slate-500">
                    {admin?.department || designation}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleProfile}
                  className="flex w-full items-center gap-3 px-4 py-3 text-sm text-slate-600 transition hover:bg-slate-50 hover:text-blue-600"
                >
                  <UserRound size={17} />
                  My Profile
                </button>

                <div className="my-1 border-t border-slate-100" />

                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center gap-3 px-4 py-3 text-sm text-red-600 transition hover:bg-red-50"
                >
                  <LogOut size={17} />
                  Sign Out
                </button>
              </div>
            </>
          )}
        </div>
      </div>
      <img
        src={logo}
        alt="CHRIST University"
        draggable={false}
        className="h-10 w-auto max-w-[30vw] shrink-0 object-contain sm:h-14 sm:max-w-[30vw] lg:h-20 lg:max-w-none"
      />
    </header>
  );
};

export default AdminHeader;
