import React, { useEffect, useState } from "react";
import { User, CalendarDays, Save, Pencil } from "lucide-react";

import api from "../../api/axios";

const NATIONALITY_OPTIONS = [
  "Afghan", "Albanian", "Algerian", "Argentine", "Australian", "Austrian",
  "Bangladeshi", "Belgian", "Bhutanese", "Brazilian", "British", "Canadian",
  "Chinese", "Danish", "Dutch", "Egyptian", "Emirati", "Filipino", "Finnish",
  "French", "German", "Ghanaian", "Greek", "Indian", "Indonesian", "Irish",
  "Italian", "Japanese", "Kenyan", "Malaysian", "Maldivian", "Nepalese",
  "New Zealander", "Nigerian", "Norwegian", "Pakistani", "Polish",
  "Portuguese", "Qatari", "Russian", "Saudi", "Singaporean", "South African",
  "South Korean", "Spanish", "Sri Lankan", "Swedish", "Swiss", "Thai",
  "American", "Vietnamese", "Other",
];

const LEGACY_COUNTRY_TO_NATIONALITY = {
  Afghanistan: "Afghan",
  Albania: "Albanian",
  Algeria: "Algerian",
  Argentina: "Argentine",
  Australia: "Australian",
  Austria: "Austrian",
  Bangladesh: "Bangladeshi",
  Belgium: "Belgian",
  Bhutan: "Bhutanese",
  Brazil: "Brazilian",
  "United Kingdom": "British",
  Canada: "Canadian",
  China: "Chinese",
  Denmark: "Danish",
  Netherlands: "Dutch",
  Egypt: "Egyptian",
  "United Arab Emirates": "Emirati",
  Philippines: "Filipino",
  Finland: "Finnish",
  France: "French",
  Germany: "German",
  Ghana: "Ghanaian",
  Greece: "Greek",
  India: "Indian",
  Indonesia: "Indonesian",
  Ireland: "Irish",
  Italy: "Italian",
  Japan: "Japanese",
  Kenya: "Kenyan",
  Malaysia: "Malaysian",
  Maldives: "Maldivian",
  Nepal: "Nepalese",
  "New Zealand": "New Zealander",
  Nigeria: "Nigerian",
  Norway: "Norwegian",
  Pakistan: "Pakistani",
  Poland: "Polish",
  Portugal: "Portuguese",
  Qatar: "Qatari",
  Russia: "Russian",
  "Saudi Arabia": "Saudi",
  Singapore: "Singaporean",
  "South Africa": "South African",
  "South Korea": "South Korean",
  Spain: "Spanish",
  "Sri Lanka": "Sri Lankan",
  Sweden: "Swedish",
  Switzerland: "Swiss",
  Thailand: "Thai",
  "United States": "American",
  Vietnam: "Vietnamese",
};

const PersonalInformationCard = () => {
  //--------------------------------------------------
  // Profile State
  //--------------------------------------------------

  const [profileData, setProfileData] = useState({
    // User

    fullName: "",

    // Personal Information

    registerNumber: "",
    admissionNumber: "",
    profileImage: "",

    dateOfBirth: "",

    gender: "",

    bloodGroup: "",

    nationality: "",

    religion: "",

    department: "",

    programme: "",

    semester: "",

    section: "",

    studentType: "",

    // Address

    address: "",

    permanentAddress: "",

    // Summary

    yearsAtUniversity: "",

    totalCredits: "",

    currentCGPA: "",

    overallAttendance: "",

    academicStanding: "",

    currentMentor: "",
  });

  //--------------------------------------------------
  // UI State
  //--------------------------------------------------

  const [loading, setLoading] = useState(true);

  const [profileExists, setProfileExists] = useState(false);

  const [isEditing, setIsEditing] = useState(false);

  const [errors, setErrors] = useState({});

  const [saveError, setSaveError] = useState("");

  const [departments, setDepartments] = useState([]);

  //--------------------------------------------------
  // Initial Load
  //--------------------------------------------------

  useEffect(() => {
    fetchProfile();
  }, []);

  //--------------------------------------------------
  // Fetch Profile
  //--------------------------------------------------

  const fetchProfile = async () => {
    try {
      const response = await api.get("/mentee/profile/personal");

      if (response.data.data) {
        const loadedProfile = {
          ...response.data.data,
          programme:
            [ "CSE AIML"].includes(response.data.data.programme)
              ? "CSE AIML"
              : response.data.data.programme || "",
          nationality:
            LEGACY_COUNTRY_TO_NATIONALITY[response.data.data.nationality] ||
            response.data.data.nationality ||
            "",
        };

        setProfileData(loadedProfile);
        setDepartments(
          Array.isArray(response.data.data.departmentOptions)
            ? response.data.data.departmentOptions
                .filter(
                  (department) =>
                    !/demo|test|sample/i.test(
                      `${department.name || ""} ${department.code || ""}`
                    )
                )
                .slice(0, 1)
            : []
        );

        window.dispatchEvent(
          new CustomEvent("student-profile-updated", {
            detail: loadedProfile,
          })
        );

        setProfileExists(true);

        setIsEditing(false);
      }
    } catch (error) {
      console.error(error);

      setProfileExists(false);

      setIsEditing(true);
    } finally {
      setLoading(false);
    }
  };

  //--------------------------------------------------
  // Handle Input Change
  //--------------------------------------------------

  const handleChange = (e) => {
    const { name, value } = e.target;

    setProfileData((prev) => ({
      ...prev,
      [name]: value,
    }));

    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
  };

  //--------------------------------------------------
  // Save
  //--------------------------------------------------

  const handleSave = async () => {
    const nextErrors = {};
    const dob = profileData.dateOfBirth
      ? String(profileData.dateOfBirth).substring(0, 10)
      : "";
    const today = new Date();
    const todayString = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

    if (!dob) {
      nextErrors.dateOfBirth = "Date of birth is required.";
    } else if (dob > todayString) {
      nextErrors.dateOfBirth = "Date of birth cannot be a future date.";
    }

    if (!profileData.gender) {
      nextErrors.gender = "Gender is required.";
    }

    if (profileData.religion && profileData.religion.length > 30) {
      nextErrors.religion = "Religion must be 30 characters or fewer.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setSaveError("Please correct the highlighted fields.");
      return;
    }

    setErrors({});
    setSaveError("");

    try {
      if (profileExists) {
        await api.put("/mentee/profile/personal", profileData);
      } else {
        await api.post("/mentee/profile/personal", profileData);

        setProfileExists(true);
      }

      setIsEditing(false);

      fetchProfile();
    } catch (error) {
      console.error(error);
      setSaveError(
        error.response?.data?.message ||
          "Unable to save personal information. Please try again."
      );
    }
  };

  //--------------------------------------------------
  // Edit
  //--------------------------------------------------

  const handleEdit = () => {
    setIsEditing(true);
  };

  //--------------------------------------------------
  // Loading
  //--------------------------------------------------

  if (loading) {
    return (
      <div className="min-w-0">Loading...</div>
    );
  }

  return (
    <div className="min-w-0">
      {/* ================= LEFT ================= */}

      <div className="col-span-12">
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4">
          {/* Header */}

          <div className="flex items-center gap-2 mb-4">
            <User size={16} className="text-blue-600" />

            <h2 className="text-base font-semibold text-blue-600">
              Personal Information
            </h2>
          </div>

          {/* Form */}

          <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
            {/* ================= Full Name ================= */}

            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Full Name
              </label>

              <input
  type="text"
  name="fullName"
  value={profileData.fullName || ""}
  readOnly
  className="w-full min-h-11 rounded-lg border border-slate-200 px-3 text-[13px] outline-none bg-slate-100 text-slate-500 cursor-not-allowed"
/>
            </div>

            {/* ================= Register Number ================= */}

            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Register Number
              </label>

              <input
  type="text"
  name="registerNumber"
  value={profileData.registerNumber || ""}
  readOnly
  className="w-full min-h-11 rounded-lg border border-slate-200 px-3 text-[13px] outline-none bg-slate-100 text-slate-500 cursor-not-allowed"
/>
            </div>

            {/* ================= Date Of Birth ================= */}

            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Date of Birth <span className="text-red-600">*</span>
              </label>

              <div className="relative">
                <CalendarDays
                  size={14}
                  className="absolute left-3 top-2.5 text-slate-400"
                />

                <input
                  type="date"
                  name="dateOfBirth"
                  value={
                    profileData.dateOfBirth
                      ? profileData.dateOfBirth.substring(0, 10)
                      : ""
                  }
                  onChange={handleChange}
                  disabled={profileExists && !isEditing}
                  max={(() => {
                    const today = new Date();
                    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
                  })()}
                  className={`w-full min-h-11 rounded-lg border pl-9 pr-3 text-[13px] outline-none disabled:bg-slate-50 ${errors.dateOfBirth ? "border-red-500" : "border-slate-200"}`}
                />
              </div>
              {errors.dateOfBirth && (
                <p className="mt-1 text-[11px] text-red-600">{errors.dateOfBirth}</p>
              )}
            </div>

            {/* ================= Admission Number ================= */}

            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Admission Number
              </label>

              <input
                type="text"
                name="admissionNumber"
                value={profileData.admissionNumber || ""}
                onChange={handleChange}
                disabled={profileExists && !isEditing}
                className="w-full min-h-11 rounded-lg border border-slate-200 px-3 text-[13px] outline-none disabled:bg-slate-50"
              />
            </div>

            {/* ================= Gender ================= */}

            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Gender <span className="text-red-600">*</span>
              </label>

              <select
                name="gender"
                value={profileData.gender || ""}
                onChange={handleChange}
                disabled={profileExists && !isEditing}
                className={`w-full min-h-11 rounded-lg border px-3 text-[13px] disabled:bg-slate-50 ${errors.gender ? "border-red-500" : "border-slate-200"}`}
              >
                <option value="">Select Gender</option>
                <option value="MALE">Male</option>
                <option value="FEMALE">Female</option>
                <option value="OTHER">Other</option>
              </select>
              {errors.gender && (
                <p className="mt-1 text-[11px] text-red-600">{errors.gender}</p>
              )}
            </div>

            {/* ================= Programme ================= */}

            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Programme
              </label>

              <select
                name="programme"
                value={profileData.programme || ""}
                onChange={handleChange}
                disabled={profileExists && !isEditing}
                className="w-full min-h-11 rounded-lg border border-slate-200 px-3 text-[13px] outline-none disabled:bg-slate-50"
              >
               <option value="CSE AIML">CSE AIML</option>
                <option value="AIML">AIML</option>
                <option value="DS">DS</option>
              </select>
            </div>

            {/* ================= Blood Group ================= */}

            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Blood Group
              </label>

              <select
                name="bloodGroup"
                value={profileData.bloodGroup || ""}
                onChange={handleChange}
                disabled={profileExists && !isEditing}
                className="w-full min-h-11 rounded-lg border border-slate-200 px-3 text-[13px] disabled:bg-slate-50"
              >
                <option value="">Select Blood Group</option>
                <option value="O_POSITIVE">O+</option>
                <option value="O_NEGATIVE">O-</option>
                <option value="A_POSITIVE">A+</option>
                <option value="A_NEGATIVE">A-</option>
                <option value="B_POSITIVE">B+</option>
                <option value="B_NEGATIVE">B-</option>
                <option value="AB_POSITIVE">AB+</option>
                <option value="AB_NEGATIVE">AB-</option>
              </select>
            </div>

            {/* ================= Semester ================= */}

            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Semester
              </label>

              <select
                name="semester"
                value={profileData.semester || ""}
                disabled
                className="w-full min-h-11 rounded-lg border border-slate-200 px-3 text-[13px] bg-slate-100 text-slate-500"
              >
                <option value="">Select Semester</option>

                {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                  <option key={sem} value={String(sem)}>
                    Semester {sem}
                  </option>
                ))}
              </select>
            </div>

            {/* ================= Nationality ================= */}

            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Nationality
              </label>

              <select
                name="nationality"
                value={profileData.nationality || ""}
                onChange={handleChange}
                disabled={profileExists && !isEditing}
                className="w-full min-h-11 rounded-lg border border-slate-200 px-3 text-[13px] outline-none disabled:bg-slate-50"
              >
                <option value="">Select Nationality</option>
                {profileData.nationality &&
                  !NATIONALITY_OPTIONS.includes(profileData.nationality) && (
                    <option value={profileData.nationality}>
                      {profileData.nationality}
                    </option>
                  )}
                {NATIONALITY_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>

            {/* ================= Section ================= */}

            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Section
              </label>

              <select
                name="section"
                value={profileData.section || ""}
                onChange={handleChange}
                disabled={profileExists && !isEditing}
                className="w-full min-h-11 rounded-lg border border-slate-200 px-3 text-[13px] disabled:bg-slate-50"
              >
                <option value="">Select Section</option>
                <option value="A">A</option>
                <option value="B">B</option>
                <option value="C">C</option>
              </select>
            </div>

            {/* ================= Religion ================= */}

            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Religion
              </label>

              <input
                type="text"
                name="religion"
                value={profileData.religion || ""}
                onChange={handleChange}
                disabled={profileExists && !isEditing}
                maxLength={30}
                className={`w-full min-h-11 rounded-lg border px-3 text-[13px] outline-none disabled:bg-slate-50 ${errors.religion ? "border-red-500" : "border-slate-200"}`}
              />
              {errors.religion && (
                <p className="mt-1 text-[11px] text-red-600">{errors.religion}</p>
              )}
            </div>

            {/* ================= Student Type ================= */}

            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Student Type
              </label>

              <select
                name="studentType"
                value={profileData.studentType || ""}
                onChange={handleChange}
                disabled={profileExists && !isEditing}
                className="w-full min-h-11 rounded-lg border border-slate-200 px-3 text-[13px] disabled:bg-slate-50"
              >
                <option value="">Select Student Type</option>
                <option value="DAY_SCHOLAR">Day Scholar</option>
                <option value="HOSTELLER">Hosteller</option>
              </select>
            </div>
            {/* ================= Department ================= */}

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Department
              </label>
              <select
                name="department"
                value={profileData.departmentId || ""}
                onChange={(event) => {
                  const department = departments.find(
                    (option) => option.id === event.target.value
                  );

                  setProfileData((prev) => ({
                    ...prev,
                    departmentId: event.target.value,
                    department: department?.name || "",
                  }));
                }}
                disabled={profileExists && !isEditing}
                className="w-full min-h-11 rounded-lg border border-slate-200 px-3 text-[13px] outline-none disabled:bg-slate-50"
              >
                <option value="">Select Department</option>
                {departments.map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.name}
                    {department.code ? ` (${department.code})` : ""}
                  </option>
                ))}
              </select>
            </div>

            {/* ================= Footer ================= */}

            <div className="sm:col-span-2 flex flex-wrap items-center justify-end gap-3 mt-2">
              {/* Buttons */}

              <div className="flex items-center gap-3">
                {profileExists ? (
                  isEditing ? (
                    <><button type="button" onClick={() => { setIsEditing(false); setSaveError(""); fetchProfile(); }} className="min-h-11 rounded-lg border border-slate-300 px-4 text-sm text-slate-700 hover:bg-slate-50">Cancel</button><button
                      type="button"
                      onClick={handleSave}
                      className="
                        flex
                        items-center
                        gap-2
                        min-h-11
                        px-5
                        rounded-lg
                        bg-gradient-to-r
                        from-blue-600
                        to-blue-500
                        text-white
                        text-[13px]
                        font-medium
                        shadow-md
                        hover:shadow-lg
                        transition
                      "
                    >
                      <Save size={15} />

                      <span>Save Changes</span>
                    </button></>
                  ) : (
                    <button
                      type="button"
                      onClick={handleEdit}
                      className="
                        flex
                        items-center
                        gap-2
                        min-h-11
                        px-5
                        rounded-lg
                        bg-gradient-to-r
                        from-amber-500
                        to-amber-400
                        text-white
                        text-[13px]
                        font-medium
                        shadow-md
                        hover:shadow-lg
                        transition
                      "
                    >
                      <Pencil size={15} />

                      <span>Edit Profile</span>
                    </button>
                  )
                ) : (
                  <button
                    type="button"
                    onClick={handleSave}
                    className="
                      flex
                      items-center
                      gap-2
                      min-h-11
                      px-5
                      rounded-lg
                      bg-gradient-to-r
                      from-green-600
                      to-green-500
                      text-white
                      text-[13px]
                      font-medium
                      shadow-md
                      hover:shadow-lg
                      transition
                    "
                  >
                    <Save size={15} />

                    <span>Create Profile</span>
                  </button>
                )}
              </div>
            </div>
            {saveError && (
              <p className="sm:col-span-2 text-right text-[12px] text-red-600">
                {saveError}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default PersonalInformationCard;
