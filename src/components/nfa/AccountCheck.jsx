import { useEffect, useState } from "react";

import { getNfaMe } from "../../api/nfa.api";
import authStorage from "../../utils/storage";

/**
 * A browser holds one login at a time. If someone signs in to another account
 * in another tab, this page would be refused with no obvious reason, so say so.
 */
export default function AccountCheck() {
  const [other, setOther] = useState("");
  const { id, email } = JSON.parse(authStorage.getItem("user") || "{}");

  useEffect(() => {
    let active = true;
    const check = () =>
      getNfaMe()
        .then((me) => active && setOther(me.id === id ? "" : me.email))
        .catch(() => {});
    check();
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      active = false;
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [id]);

  if (!other) return null;
  return (
    <div role="alert" className="fixed inset-x-4 bottom-4 z-[60] mx-auto max-w-2xl rounded-2xl border border-red-200 bg-white px-5 py-4 text-sm text-red-900 shadow-2xl">
      <p className="font-semibold">You are now signed in as {other} in this browser.</p>
      <p className="mt-1">
        This page belongs to {email}, so nothing can be saved or sent from it. Keep this tab open, sign in
        as {email} in another tab, then come back here. What you typed stays on this page.
      </p>
    </div>
  );
}
