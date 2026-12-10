import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import logoUrl from "../assets/logo.png";

// Completed-meetings PDF for one mentor, laid out like the Mentor Report
// template: navy header with logo, "Mentor Information" table, then the
// meetings table, and a footer with generated time and page number.

const NAVY = [22, 58, 107];
const GOLD = [212, 175, 90];
const LABEL_BG = [234, 240, 248];
const BORDER = [216, 226, 238];
const TEXT = [30, 41, 59];
const MUTED = [82, 101, 122];

const na = (v) =>
  v === null || v === undefined || String(v).trim() === "" ? "N/A" : String(v);

// Loads the logo and turns it white (keeps its shape) for the navy header.
const loadWhiteLogo = () =>
  new Promise((resolve) => {
    if (typeof Image === "undefined") return resolve(null);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0);
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const px = data.data;
        for (let i = 0; i < px.length; i += 4) {
          const light = (px[i] + px[i + 1] + px[i + 2]) / 3;
          // near-white background becomes transparent, the rest white
          const alpha = light > 235 ? 0 : px[i + 3];
          px[i] = 255;
          px[i + 1] = 255;
          px[i + 2] = 255;
          px[i + 3] = alpha;
        }
        ctx.putImageData(data, 0, 0);
        resolve({ dataUrl: canvas.toDataURL("image/png"), ratio: img.naturalWidth / img.naturalHeight });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = logoUrl;
  });

const getDate = (m) => {
  const d = new Date(m?.startAt ?? m?.startTime ?? m?.scheduledAt ?? m?.date ?? "");
  return Number.isNaN(d.getTime()) ? null : d;
};
const getEnd = (m) => {
  const d = new Date(m?.endAt ?? m?.endTime ?? "");
  return Number.isNaN(d.getTime()) ? null : d;
};
const time = (d) =>
  d ? d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }) : "";

export const generateCompletedMeetingsReport = async ({
  mentor = {},
  meetings = [],
  filtersLabel = "",
}) => {
  const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const W = pdf.internal.pageSize.getWidth();
  const H = pdf.internal.pageSize.getHeight();
  const M = 14;

  const mentorName = na(mentor.fullName ?? mentor.name);
  const department = na(
    typeof mentor.department === "string"
      ? mentor.department
      : mentor.department?.name ?? mentor.departmentName
  );
  const designation = na(mentor.designation ?? mentor.profile?.designation ?? mentor.teacher_profiles?.designation);
  const email = na(mentor.email);
  const phone = na(mentor.phone ?? mentor.phoneNumber ?? mentor.contactNumber);
  const students = new Set(meetings.map((m) => m?.student?.id ?? m?.studentName).filter(Boolean));

  const generatedAt = new Date().toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

  // ---- Header band ----
  pdf.setFillColor(...NAVY);
  pdf.rect(0, 0, W, 34, "F");
  pdf.setFillColor(...GOLD);
  pdf.rect(0, 34, W, 1.6, "F");

  pdf.setFont("times", "bold");
  pdf.setFontSize(9);
  pdf.setTextColor(...GOLD);
  pdf.text("MENTORING SYSTEM", M, 9);

  pdf.setFontSize(22);
  pdf.setTextColor(255, 255, 255);
  pdf.text("COMPLETED MEETINGS", M, 20);

  pdf.setFont("times", "normal");
  pdf.setFontSize(10);
  pdf.text(department === "N/A" ? "Mentor Meetings Report" : `Department of ${department}`, M, 28.5);

  const logo = await loadWhiteLogo();
  if (logo) {
    const h = 14;
    const w = h * logo.ratio;
    pdf.addImage(logo.dataUrl, "PNG", W - M - w, 10, w, h);
  }

  // ---- Mentor Information ----
  pdf.setFont("times", "bold");
  pdf.setFontSize(13);
  pdf.setTextColor(...NAVY);
  pdf.text("Mentor Information", M, 48);

  const infoRows = [
    ["Mentor Name", mentorName, "Designation", designation],
    ["Department", department, "Completed Meetings", String(meetings.length)],
    ["Email", email, "Students Met", String(students.size)],
    ["Phone", phone, "Filters", filtersLabel || "None"],
  ];

  autoTable(pdf, {
    startY: 52,
    theme: "grid",
    margin: { left: M, right: M },
    body: infoRows,
    styles: {
      font: "times",
      fontSize: 9,
      cellPadding: 3.2,
      textColor: TEXT,
      lineColor: BORDER,
      lineWidth: 0.2,
      overflow: "linebreak",
    },
    columnStyles: {
      0: { cellWidth: 32, fontStyle: "bold", fillColor: LABEL_BG },
      1: { cellWidth: 100 },
      2: { cellWidth: 38, fontStyle: "bold", fillColor: LABEL_BG },
      3: { cellWidth: "auto" },
    },
  });

  // ---- Completed meetings table ----
  const startY = pdf.lastAutoTable.finalY + 12;
  pdf.setFont("times", "bold");
  pdf.setFontSize(13);
  pdf.setTextColor(...NAVY);
  pdf.text("Completed Meetings", M, startY);

  const rows = meetings.map((m, i) => {
    const d = getDate(m);
    const e = getEnd(m);
    return [
      i + 1,
      d ? d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "N/A",
      d ? `${time(d)}${e ? ` – ${time(e)}` : ""}` : "N/A",
      na(m?.student?.registerNumber),
      na(m?.studentName ?? m?.student?.fullName),
      na(m?.title ?? m?.meetingTitle ?? m?.topic),
      [m?.mode, m?.venue ?? m?.location].filter((v) => v && !/^https?:\/\//i.test(String(v))).join(" · ") || "N/A",
    ];
  });

  autoTable(pdf, {
    startY: startY + 5,
    theme: "grid",
    head: [["#", "Date", "Time", "Register No.", "Student Name", "Meeting Title", "Mode / Venue"]],
    body: rows.length ? rows : [["", "No completed meetings for the selected filters.", "", "", "", "", ""]],
    margin: { top: 14, left: M, right: M, bottom: 18 },
    showHead: "everyPage",
    styles: {
      font: "times",
      fontSize: 8.5,
      cellPadding: 3,
      textColor: TEXT,
      lineColor: BORDER,
      lineWidth: 0.2,
      overflow: "linebreak",
      valign: "middle",
    },
    headStyles: { fillColor: NAVY, textColor: [255, 255, 255], fontStyle: "bold" },
    alternateRowStyles: { fillColor: [247, 250, 253] },
    columnStyles: {
      0: { cellWidth: 10, halign: "center" },
      1: { cellWidth: 28 },
      2: { cellWidth: 36 },
      3: { cellWidth: 28 },
      4: { cellWidth: 52 },
      5: { cellWidth: "auto" },
      6: { cellWidth: 40, halign: "center" },
    },
  });

  // ---- Footer on every page ----
  const pages = pdf.internal.getNumberOfPages();
  for (let p = 1; p <= pages; p += 1) {
    pdf.setPage(p);
    pdf.setDrawColor(...BORDER);
    pdf.setLineWidth(0.3);
    pdf.line(M, H - 12, W - M, H - 12);
    pdf.setFont("times", "normal");
    pdf.setFontSize(8);
    pdf.setTextColor(...MUTED);
    pdf.text("Mentor-Mentee System | Department Report", M, H - 7);
    pdf.text(`Generated: ${generatedAt}`, W / 2, H - 7, { align: "center" });
    pdf.text(`Page ${p}`, W - M, H - 7, { align: "right" });
  }

  const safe = mentorName.replace(/[^a-z0-9_-]+/gi, "_").replace(/^_+|_+$/g, "") || "Mentor";
  pdf.save(`Completed_Meetings_${safe}.pdf`);
};
