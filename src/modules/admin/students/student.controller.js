import { createRequire } from "module";

import StudentService from "./student.service.js";
import asyncHandler from "../../../utils/asyncHandler.js";
import ApiError from "../../../utils/ApiError.js";

const require = createRequire(import.meta.url);
const pdfParse = require("pdf-parse");

const extractStudentRecordsFromPdf = async (buffer) => {
  const pageRows = [];
  const parsingErrors = [];

  const result = await pdfParse(buffer, {
    version: "v1.10.88",

    pagerender: async (page) => {
      const content = await page.getTextContent({
        normalizeWhitespace: false,
        disableCombineTextItems: true,
      });

      const items = content.items
        .map((item) => ({
          text: String(item.str || "").trim(),
          x: item.transform[4],
          y: item.transform[5],
        }))
        .filter((item) => item.text);

      // A fresh Map for every page.
      const rows = new Map();

      for (const item of items) {
        const y = Math.round(item.y * 100) / 100;

        if (!rows.has(y)) {
          rows.set(y, {
            registerNumber: "",
            fullName: "",
            email: "",
            semester: "",
          });
        }

        const row = rows.get(y);

        if (item.x < 150) {
          row.registerNumber += item.text;
        } else if (item.x < 300) {
          row.fullName += `${item.text} `;
        } else if (item.x < 650) {
          row.email += item.text;
        } else {
          row.semester += item.text;
        }
      }

      const orderedRows = [...rows.entries()].sort(
        (a, b) => b[0] - a[0],
      );

      const pageRecords = [];

      for (const [, row] of orderedRows) {
        const registerNumber = row.registerNumber.trim();

        if (!/^\d{7}$/.test(registerNumber)) {
          continue;
        }

        const student = {
          registerNumber,
          fullName: row.fullName.replace(/\s+/g, " ").trim(),
          email: row.email.trim().toLowerCase(),
          semesterNumber: /^\d+$/.test(row.semester.trim())
            ? Number(row.semester.trim())
            : null,
          sourceRow:
            pageRows.reduce(
              (total, previousPage) => total + previousPage.length,
              0,
            ) +
            pageRecords.length +
            1,
        };

        const errors = [];

        if (!student.fullName) {
          errors.push("Student name is missing");
        } else if (!/^[A-Za-z][A-Za-z .'-]*$/.test(student.fullName)) {
          errors.push("Student name contains unexpected characters");
        }

        if (
          !/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(
            student.email,
          )
        ) {
          errors.push("Student email is missing or invalid");
        }

        if (
          !Number.isInteger(student.semesterNumber) ||
          student.semesterNumber < 1 ||
          student.semesterNumber > 8
        ) {
          errors.push("Semester is missing or invalid");
        }

        if (errors.length) {
          parsingErrors.push({
            row: student.sourceRow,
            registerNumber,
            reasons: errors,
          });
        }

        pageRecords.push(student);
      }

      pageRows.push(pageRecords);

      return JSON.stringify(items);
    },
  });

  if (!result || !result.numpages) {
    throw new ApiError(400, "The uploaded PDF could not be read");
  }

  const students = pageRows.flat();

  if (!students.length) {
    throw new ApiError(
      400,
      "No student records could be identified in the uploaded PDF",
    );
  }

  const seenRegisters = new Set();
  const seenEmails = new Set();

  for (const student of students) {
    const registerKey = student.registerNumber.toLowerCase();
    const emailKey = student.email.toLowerCase();

    if (seenRegisters.has(registerKey)) {
      parsingErrors.push({
        row: student.sourceRow,
        registerNumber: student.registerNumber,
        reason: "Duplicate register number in uploaded PDF",
      });
    }

    if (emailKey && seenEmails.has(emailKey)) {
      parsingErrors.push({
        row: student.sourceRow,
        email: student.email,
        reason: "Duplicate email address in uploaded PDF",
      });
    }

    seenRegisters.add(registerKey);

    if (emailKey) {
      seenEmails.add(emailKey);
    }
  }

  return {
    students,
    parsingErrors,
    pageCount: result.numpages,
  };
};

class StudentController {
  deleteStudent = asyncHandler(async (req, res) => {
    const result = await StudentService.deleteStudent(
      req.params.studentId,
    );

    return res.status(200).json({
      success: true,
      message: result.message,
      data: result,
    });
  });

  importStudents = asyncHandler(async (req, res) => {
    if (!req.file) {
      throw new ApiError(400, "Student PDF file is required");
    }

    const isPdf =
      req.file.mimetype === "application/pdf" ||
      req.file.originalname.toLowerCase().endsWith(".pdf");

    if (!isPdf) {
      throw new ApiError(400, "Only PDF files are allowed");
    }

    const { departmentId, termId } = req.body;

    if (!departmentId) {
      throw new ApiError(400, "Department is required");
    }

    if (!termId) {
      throw new ApiError(400, "Academic term is required");
    }

    let extracted;

    try {
      extracted = await extractStudentRecordsFromPdf(req.file.buffer);
    } catch (error) {
      console.error("PDF positional extraction failed:", error);

      if (error instanceof ApiError) {
        throw error;
      }

      throw new ApiError(
        400,
        "Unable to extract student records from this PDF",
      );
    }

    console.log("PDF pages:", extracted.pageCount);
    console.log("PDF records extracted:", extracted.students.length);
    console.log("PDF parsing errors:", extracted.parsingErrors.length);

    const result = await StudentService.importStudentsFromPdf({
      students: extracted.students,
      parsingErrors: extracted.parsingErrors,
      departmentId,
      termId,
    });

    return res.status(201).json({
      success: true,
      message: `${result.importedCount} student(s) imported successfully`,
      data: result,
    });
  });
}

export default new StudentController();
