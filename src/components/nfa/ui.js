export const button =
  "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60";
export const primary = `${button} bg-blue-600 text-white hover:bg-blue-700`;
export const secondary = `${button} border border-slate-200 bg-white text-slate-700 hover:bg-slate-50`;
export const danger = `${button} border border-red-200 bg-white text-red-600 hover:bg-red-50`;
export const card = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";
export const input =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50 disabled:text-slate-500";
export const label = "mb-1.5 block text-sm font-medium text-slate-700";

export const STAGES = {
  TEACHER: "Teacher",
  HOD: "HOD",
  DEAN: "Dean",
  ASSISTANT_DIRECTOR: "Assistant Director",
  DIRECTOR: "Director",
};

export const statusOf = ({ status, stage }) =>
  ({
    DRAFT: { text: "Draft", tone: "bg-slate-100 text-slate-600" },
    PENDING: { text: `Waiting for ${STAGES[stage]}`, tone: "bg-amber-100 text-amber-800" },
    REJECTED: { text: "Rejected", tone: "bg-red-100 text-red-700" },
    WITHDRAWN: { text: "Withdrawn", tone: "bg-slate-200 text-slate-700" },
    APPROVED: { text: "Approved", tone: "bg-emerald-100 text-emerald-700" },
    ARCHIVED: { text: "Scanned copy", tone: "bg-indigo-100 text-indigo-700" },
  })[status];

export const showDate = (iso) => iso.split("-").reverse().join("-");

export const today = () => new Date().toLocaleDateString("en-CA");
