import christLogoUrl from "../assets/christ-logo-header.png";

export const REPORT_COLORS = {
  navy: [18, 59, 112],
  blueLight: [234, 241, 248],
  rowFill: [247, 250, 253],
  muted: [82, 101, 122],
  border: [216, 226, 238],
  gold: [226, 195, 127],
  pageMargin: 15,
};

export const drawMentoringReportHeader = async (pdf, title) => {
  const pageWidth = pdf.internal.pageSize.getWidth();
  const { navy, gold, pageMargin } = REPORT_COLORS;
  const unitScale = (72 / 25.4) / (pdf.internal.scaleFactor || 1);
  const headerHeight = 38 * unitScale;
  const margin = pageMargin * unitScale;
  const logo = new Image();
  logo.src = christLogoUrl;
  await logo.decode();

  pdf.setFillColor(...navy);
  pdf.rect(0, 0, pageWidth, headerHeight, "F");
  pdf.setFillColor(...gold);
  pdf.rect(0, 36.5 * unitScale, pageWidth, 1.5 * unitScale, "F");

  pdf.setTextColor(...gold);
  pdf.setFont("times", "bold");
  pdf.setFontSize(10);
  pdf.text("MENTORING SYSTEM", margin, 10 * unitScale);

  pdf.setTextColor(255, 255, 255);
  pdf.setFontSize(20);
  pdf.text(String(title).toUpperCase(), margin, 21 * unitScale);

  pdf.setFont("times", "normal");
  pdf.setFontSize(10);
  pdf.text(
    "Department of Artificial Intelligence and Data Science Engineering",
    margin,
    30 * unitScale
  );

  const logoWidth = 60 * unitScale;
  const logoHeight = (logoWidth * logo.naturalHeight) / logo.naturalWidth;
  pdf.addImage(
    logo,
    "PNG",
    pageWidth - margin - logoWidth,
    (headerHeight - logoHeight) / 2,
    logoWidth,
    logoHeight
  );
};

export const drawMentoringReportFooter = (pdf, generatedAt) => {
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const { border, muted, pageMargin } = REPORT_COLORS;
  const unitScale = (72 / 25.4) / (pdf.internal.scaleFactor || 1);
  const margin = pageMargin * unitScale;

  pdf.setDrawColor(...border);
  pdf.setLineWidth(0.3);
  pdf.line(
    margin,
    pageHeight - 12 * unitScale,
    pageWidth - margin,
    pageHeight - 12 * unitScale
  );

  pdf.setFont("times", "normal");
  pdf.setFontSize(7);
  pdf.setTextColor(...muted);
  pdf.text(
    "Mentoring System | Department Report",
    margin,
    pageHeight - 7 * unitScale
  );
  pdf.text(`Generated: ${generatedAt}`, pageWidth / 2, pageHeight - 7 * unitScale, {
    align: "center",
  });
  pdf.text(
    `Page ${pdf.internal.getCurrentPageInfo().pageNumber}`,
    pageWidth - margin,
    pageHeight - 7 * unitScale,
    { align: "right" }
  );
};
