import { useState } from "react";
import { useSearchParams } from "react-router-dom";

import { createAcademicSemester, getAcademicOverview, getAcademicSemester, getBacklogs } from "../api/academic.api";
import BacklogModal from "../components/Academics/BacklogModal";
import ClearedBacklogModal from "../components/Academics/ClearedBacklogModal";
import SemesterTable from "../components/Academics/SemesterTable";
import SubjectCountStep from "../components/Academics/SubjectCountStep";
import SubjectEntryForm from "../components/Academics/SubjectEntryForm";
import { notifyError, notifySuccess } from "../utils/notify";
import { STUDIES, messageOf, unwrap, useLoad, useStudent } from "./helpers";
import { downloadMarksCard } from "./marksCardPdf";
import { Glide, Loading, PageHead, Panel, Problem, Switch } from "./ui";

const loadMarks = async () => {
  const [overview, backlogs] = await Promise.all([
    getAcademicOverview().then(unwrap),
    getBacklogs().then(unwrap).catch(() => null),
  ]);
  return { ...overview, activeBacklogs: Number(backlogs?.activeCount) || 0 };
};

const numberOrNull = (value) => (value === "" || value === null || value === undefined ? null : Number(value));

/** Typing in a semester for the first time: how many subjects, then their marks. */
const AddSemester = ({ semester, onDone, onClose }) => {
  const [count, setCount] = useState(null);

  const save = async (subjects) => {
    try {
      await createAcademicSemester({
        semesterNumber: semester,
        subjects: subjects.map((subject) => ({
          courseCode: subject.courseCode,
          courseName: subject.courseName,
          credits: Number(subject.credits),
          subjectType: subject.subjectType,
          cia1: numberOrNull(subject.cia1),
          mse: numberOrNull(subject.mse),
          cia3: numberOrNull(subject.cia3),
          ese: numberOrNull(subject.ese),
          maximumMarks: numberOrNull(subject.maxMarks),
          totalMarksObtained: numberOrNull(subject.totalMarks),
          grade: subject.grade || null,
          gradePoint: numberOrNull(subject.gradePoint),
        })),
      });
      notifySuccess(`Semester ${semester} marks are saved.`);
      onDone();
    } catch (error) {
      notifyError(messageOf(error, "The marks could not be saved. Please try again."));
    }
  };

  return (
    <div className="s-shade">
      <div style={{ width: "100%", maxWidth: count ? 900 : 520 }}>
        {count ? (
          <SubjectEntryForm semesterNumber={semester} subjectCount={count} onBack={() => setCount(null)} onComplete={save} />
        ) : (
          <SubjectCountStep semesterNumber={semester} onBack={onClose} onContinue={(value) => setCount(Number(value))} />
        )}
      </div>
    </div>
  );
};

const Marks = () => {
  const { student } = useStudent();
  const [params, setParams] = useSearchParams();
  const { data, error, loading, reload } = useLoad(loadMarks);
  const [adding, setAdding] = useState(false);
  const [backlogs, setBacklogs] = useState(null);
  const [version, setVersion] = useState(0);

  const head = <PageHead title="Studies"><Switch label="Studies" items={STUDIES} /></PageHead>;
  if (loading && !data) return <>{head}<Loading what="your marks" /></>;
  if (!data) return <>{head}<Problem text={error} onRetry={reload} /></>;

  const semesters = data.semesters ?? [];
  const current = Number(data.currentSemester) || 1;
  const recordOf = (number) => semesters.find((item) => item.semesterNumber === number && item.hasRecord && number < current);
  const latest = semesters.filter((item) => recordOf(item.semesterNumber)).at(-1)?.semesterNumber;
  const asked = Number(params.get("semester"));
  const selected = asked >= 1 && asked < current ? asked : latest ?? Math.max(1, current - 1);
  const record = recordOf(selected);
  const withMarks = semesters.filter((item) => recordOf(item.semesterNumber) && item.sgpa).length;
  const cgpa = Number(data.overall?.currentCGPA) || 0;

  const refresh = () => {
    setVersion((value) => value + 1);
    reload();
  };
  const download = async () => {
    try {
      const subjects = unwrap(await getAcademicSemester(selected))?.subjects ?? [];
      await downloadMarksCard({ student: { ...student, fullName: data.fullName, registerNumber: data.registerNumber }, semester: selected, subjects, sgpa: record?.sgpa, cgpa });
    } catch (err) {
      notifyError(messageOf(err, "The marks card could not be made. Please try again."));
    }
  };

  return (
    <>
      {head}
      <Problem text={error} onRetry={reload} />
      <div className="s-grid">
        <Panel tone="butter" size="wide">
          <div className="s-row"><h2>Your semesters</h2><span style={{ fontWeight: 500 }}>SGPA out of 4</span></div>
          <Glide className="s-sems pills" role="group" aria-label="Semester" style={{ marginTop: 18 }}>
            {Array.from({ length: 8 }, (_, index) => index + 1).map((number) => {
              const sgpa = Number(recordOf(number)?.sgpa) || 0;
              const text = number > current ? "" : number === current ? "Now" : sgpa ? sgpa.toFixed(2) : recordOf(number) ? "Open" : "Add";
              return (
                <button key={number} type="button" disabled={number >= current} aria-pressed={number === selected && current > 1} aria-label={`Semester ${number}${text ? `, ${text}` : ", not started"}`} onClick={() => setParams({ semester: number }, { replace: true })} className={number > current ? "later" : recordOf(number) ? "" : "open"}>
                  <b>{number}</b><span>{text}</span>
                </button>
              );
            })}
          </Glide>
        </Panel>
        <Panel tone="lilac">
          <div className="s-row" style={{ alignItems: "flex-end" }}>
            <div><h2>CGPA</h2><strong className="s-num" style={{ fontSize: "3.4rem" }}>{cgpa ? cgpa.toFixed(2) : "–"}</strong></div>
            <p style={{ fontWeight: 500 }}>
              {data.activeBacklogs ? `${data.activeBacklogs} backlog${data.activeBacklogs === 1 ? "" : "s"}` : "No backlogs"}
              <br />
              {withMarks} semester{withMarks === 1 ? "" : "s"} counted
            </p>
          </div>
          <div className="s-actions" style={{ marginTop: 14 }}>
            <button type="button" className="s-ghost" onClick={() => setBacklogs("open")}>Backlogs</button>
            <button type="button" className="s-ghost" onClick={() => setBacklogs("cleared")}>Cleared</button>
          </div>
        </Panel>

        {current === 1 ? (
          <Panel size="full"><p className="s-empty">You are in your first semester. Your marks go here once it ends.</p></Panel>
        ) : record ? (
          <div style={{ flex: "1 1 100%", minWidth: 0 }}>
            <div className="s-actions" style={{ justifyContent: "flex-end", marginBottom: 12 }}>
              <button type="button" className="s-ghost" onClick={download}>Download PDF</button>
            </div>
            <SemesterTable key={`${selected}-${version}`} semesterNumber={selected} onSaved={reload} />
          </div>
        ) : (
          <Panel size="full" style={{ textAlign: "center" }}>
            <h2>Semester {selected} has no marks yet</h2>
            <p style={{ margin: "8px 0 18px" }}>Keep your marks card open while you fill this in.</p>
            <button type="button" className="s-btn" onClick={() => setAdding(true)}>Add marks</button>
          </Panel>
        )}
      </div>

      {adding && <AddSemester semester={selected} onClose={() => setAdding(false)} onDone={() => { setAdding(false); refresh(); }} />}
      <BacklogModal isOpen={backlogs === "open"} onClose={() => setBacklogs(null)} onBacklogChange={reload} />
      <ClearedBacklogModal isOpen={backlogs === "cleared"} onClose={() => setBacklogs(null)} onBacklogChange={reload} />
    </>
  );
};

export default Marks;
