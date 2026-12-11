// Date-range helpers shared by DateRangePicker and the admin meeting lists.
// Range value is a string "YYYY-MM-DD|YYYY-MM-DD" (either side may be empty),
// or "" for no date filter.

export const pad = (n) => String(n).padStart(2, "0");
export const toKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const parseRange = (value) => {
  const [from = "", to = ""] = String(value || "").split("|");
  return { from, to };
};

// dateKey is a local "YYYY-MM-DD" string.
export const isInDateRange = (dateKey, value) => {
  const { from, to } = parseRange(value);
  if (!from && !to) return true;
  if (!dateKey) return false;
  if (from && dateKey < from) return false;
  if (to && dateKey > to) return false;
  return true;
};

const fmt = (key) => {
  if (!key) return "";
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

export const formatDateRange = (value) => {
  const { from, to } = parseRange(value);
  if (!from && !to) return "";
  if (from && to) return from === to ? fmt(from) : `${fmt(from)} – ${fmt(to)}`;
  return from ? `From ${fmt(from)}` : `Until ${fmt(to)}`;
};
