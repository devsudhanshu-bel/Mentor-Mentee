// 10-point scale, matching GRADE_POINTS in academic.service.js.
export const gradePointMap = {
  "O": 10,
  "A+": 10,
  "A": 9,
  "A-": 8,
  "B+": 7,
  "B": 6,
  "B-": 5,
  "C": 5,
  "P": 4,
  "F": 0,
};

export const getGradePoint = (grade) => {
  return gradePointMap[grade] ?? 0;
};

export const calculateSemesterGPA = (subjects) => {

  let totalCredits = 0;
  let totalCreditPoints = 0;

  for (const subject of subjects) {

    totalCredits += subject.credits;

    totalCreditPoints +=
      subject.credits * getGradePoint(subject.grade);

  }

  if (totalCredits === 0) return 0;

  return Number((totalCreditPoints / totalCredits).toFixed(2));

};