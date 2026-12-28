// Remembers, per account and browser, which app updates were already opened from the bell.
import authStorage from "./storage";

const key = () => {
  let id = "";
  try {
    id = JSON.parse(authStorage.getItem("user") || "{}").id ?? "";
  } catch {
    /* unreadable: one shared key is fine */
  }
  return `updatesSeen:${id}`;
};

/** The ids that were not opened yet. Nothing when the browser cannot remember it. */
export const unseenOf = (updates) => {
  try {
    const seen = JSON.parse(localStorage.getItem(key()) || "[]");
    return updates.map(({ id }) => id).filter((id) => !seen.includes(id));
  } catch {
    return [];
  }
};

export const markSeen = (updates) => {
  try {
    localStorage.setItem(key(), JSON.stringify(updates.map(({ id }) => id)));
  } catch {
    /* storage blocked */
  }
};
