(function () {
  "use strict";

  if (window.__adseStudentScrollInstalled) return;
  window.__adseStudentScrollInstalled = true;

  const selector = "aside nav.overflow-y-auto";
  const key = "adse-student-sidebar-position";

  let currentNav = null;
  let savedPosition = 0;
  let restoring = false;

  function isStudent() {
    return location.pathname.startsWith("/student/");
  }

  function getNav() {
    return isStudent()
      ? document.querySelector(selector)
      : null;
  }

  function readPosition() {
    try {
      const value = Number(sessionStorage.getItem(key));
      return Number.isFinite(value) && value >= 0 ? value : 0;
    } catch (_) {
      return 0;
    }
  }

  function savePosition(position) {
    if (!Number.isFinite(position)) return;

    savedPosition = position;

    try {
      sessionStorage.setItem(key, String(position));
    } catch (_) {}
  }

  function onScroll() {
    if (!restoring && currentNav) {
      savePosition(currentNav.scrollTop);
    }
  }

  function restore(nav) {
    restoring = true;

    const position = savedPosition;

    nav.scrollTop = position;

    requestAnimationFrame(function () {
      if (nav.isConnected) {
        nav.scrollTop = position;
      }

      restoring = false;
    });
  }

  function checkSidebar() {
    const nav = getNav();

    if (!nav || nav === currentNav) return;

    if (currentNav) {
      currentNav.removeEventListener("scroll", onScroll);
    }

    currentNav = nav;

    restore(nav);

    nav.addEventListener("scroll", onScroll, {
      passive: true
    });
  }

  function beforeNavigation(event) {
    if (!isStudent()) return;

    const target = event.target;
    if (!(target instanceof Element)) return;

    const link = target.closest("aside nav a[href]");
    if (!link) return;

    const nav = getNav();

    if (nav) {
      savePosition(nav.scrollTop);
    }
  }

  function start() {
    savedPosition = readPosition();

    document.addEventListener(
      "click",
      beforeNavigation,
      true
    );

    const observer = new MutationObserver(checkSidebar);

    observer.observe(document.body, {
      childList: true,
      subtree: true
    });

    checkSidebar();
  }

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      start,
      { once: true }
    );
  } else {
    start();
  }
})();
