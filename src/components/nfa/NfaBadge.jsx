import { useEffect, useState } from "react";

import { getNfaBadge, NFA_CHANGED } from "../../api/nfa.api";

/** Count of NFAs waiting for this user, or decided since they last looked. */
export default function NfaBadge() {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let active = true;
    const load = () =>
      getNfaBadge()
        .then((result) => active && setCount(result.count))
        .catch(() => {});
    load();
    window.addEventListener(NFA_CHANGED, load);
    window.addEventListener("focus", load);
    return () => {
      active = false;
      window.removeEventListener(NFA_CHANGED, load);
      window.removeEventListener("focus", load);
    };
  }, []);

  if (!count) return null;
  return (
    <span
      aria-label={`${count} NFA updates`}
      className="ml-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1.5 text-[11px] font-semibold text-white"
    >
      {count}
    </span>
  );
}
