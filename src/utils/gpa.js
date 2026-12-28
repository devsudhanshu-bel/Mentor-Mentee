/** The CGPA for lists. Students with marks from the old form have none until they update them. */
export const cgpaText = (student, empty = "—") => {
  if (student?.oldSemesters?.length) return "Not updated yet";
  const value = student?.currentCGPA;
  return value === null || value === undefined || value === "" || !Number.isFinite(Number(value)) ? empty : Number(value).toFixed(2);
};
