// Reading the student list PDF, and the reasons given when it is refused.
// The database is replaced in memory. Run: npm test
import "dotenv/config";
import assert from "node:assert/strict";
import test from "node:test";
import PDFDocument from "pdfkit";

const { default: hodPrisma } = await import("../src/config/prisma.hod.js");
const { default: controller } = await import("../src/modules/admin/students/student.controller.js");

const pdf = (rows) =>
  new Promise((resolve) => {
    const doc = new PDFDocument({ size: [900, 600] });
    const parts = [];
    doc.on("data", (part) => parts.push(part));
    doc.on("end", () => resolve(Buffer.concat(parts)));
    rows.forEach((row, line) =>
      [60, 180, 350, 700].forEach((x, column) => doc.fontSize(9).text(row[column], x, 60 + line * 20, { lineBreak: false })),
    );
    doc.end();
  });

const upload = async (rows) => {
  const file = { buffer: await pdf(rows), mimetype: "application/pdf", originalname: "list.pdf" };
  return new Promise((resolve) => {
    controller.importStudents({ file, body: { departmentId: "d", termId: "t" } }, {}, resolve);
  });
};

const row = (n, change = {}) => Object.values({ register: String(9999000 + n), name: "Test Person", email: `p${n}@example.com`, semester: "1", ...change });

test("small PDFs are read every time", async () => {
  hodPrisma.departments.findUnique = async () => null; // stops right after reading
  for (let n = 1; n <= 12; n += 1) {
    const error = await upload(Array.from({ length: n }, (_, i) => row(i)));
    assert.match(error.message, /department was not found/);
  }
});

test("a refused list names each wrong row once, with the reason", async () => {
  hodPrisma.departments.findUnique = async () => ({ id: "d" });
  hodPrisma.academic_terms.findUnique = async () => ({ id: "t" });
  const error = await upload([row(1), row(2, { semester: "9" }), row(3, { email: "nope" })]);
  assert.equal(error.statusCode, 400);
  assert.deepEqual(error.parsingErrors.map((item) => [item.row, item.reason]), [
    [2, "Semester is missing or invalid"],
    [3, "Student email is missing or invalid"],
  ]);
});
