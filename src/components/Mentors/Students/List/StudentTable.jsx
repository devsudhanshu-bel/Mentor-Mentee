import { useNavigate } from "react-router-dom";
import { MessageSquare, CalendarPlus, ChevronRight } from "lucide-react";

const statusDot = (status) => {
  const value = String(status || "").toUpperCase();
  if (value === "ACTIVE") return "bg-emerald-500";
  if (value === "INACTIVE" || value === "TRANSFERRED") return "bg-amber-500";
  return "bg-slate-400";
};

/** Compact table view of the mentor's students (alternative to the card grid). */
const StudentTable = ({ students = [] }) => {
  const navigate = useNavigate();

  const open = (student) =>
    navigate(`/mentor/students/${encodeURIComponent(student.studentId)}/overview`);

  return (
    <div className="no-lift overflow-hidden rounded-xl border border-line bg-surface">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-line text-left text-[11px] font-semibold uppercase tracking-wider text-fg-subtle">
              <th className="px-4 py-3">Student</th>
              <th className="px-4 py-3">Register no.</th>
              <th className="px-4 py-3">Programme</th>
              <th className="px-4 py-3 text-center">Sem</th>
              <th className="px-4 py-3 text-right">CGPA</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {students.map((student) => (
              <tr
                key={student.assignmentId || student.studentId}
                onClick={() => open(student)}
                className="group cursor-pointer transition-colors hover:bg-surface-2"
              >
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-accent-soft text-xs font-semibold text-accent">
                      {student.profileImage ? (
                        <img src={student.profileImage} alt="" className="h-full w-full object-cover" />
                      ) : (
                        String(student.name || "?").charAt(0)
                      )}
                    </span>
                    <span className="font-medium text-fg">{student.name || "Student"}</span>
                  </div>
                </td>
                <td className="px-4 py-3 tabular-nums text-fg-muted">{student.registerNumber || "—"}</td>
                <td className="px-4 py-3 text-fg-muted">{student.programme || "—"}</td>
                <td className="px-4 py-3 text-center tabular-nums text-fg-muted">{student.semester ?? "—"}</td>
                <td className="px-4 py-3 text-right font-semibold tabular-nums text-fg">
                  {student.currentCGPA != null && student.currentCGPA !== "" ? Number(student.currentCGPA).toFixed(2) : "—"}
                </td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-fg-muted">
                    <span className={`h-2 w-2 rounded-full ${statusDot(student.status)}`} />
                    {String(student.status || "—").toLowerCase().replace(/^\w/, (c) => c.toUpperCase())}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1 opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100">
                    <button
                      type="button"
                      title="Message"
                      aria-label={`Message ${student.name}`}
                      onClick={(event) => {
                        event.stopPropagation();
                        navigate("/mentor/discussions");
                      }}
                      className="rounded-md p-1.5 text-fg-subtle hover:bg-surface-3 hover:text-accent"
                    >
                      <MessageSquare size={15} />
                    </button>
                    <button
                      type="button"
                      title="Schedule meeting"
                      aria-label={`Schedule a meeting with ${student.name}`}
                      onClick={(event) => {
                        event.stopPropagation();
                        navigate("/mentor/meetings");
                      }}
                      className="rounded-md p-1.5 text-fg-subtle hover:bg-surface-3 hover:text-accent"
                    >
                      <CalendarPlus size={15} />
                    </button>
                    <ChevronRight size={16} className="text-fg-subtle" />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default StudentTable;
