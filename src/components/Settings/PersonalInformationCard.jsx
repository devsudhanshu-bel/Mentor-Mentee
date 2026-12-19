import React, { useEffect, useState } from "react";
import { CalendarDays, CheckCircle2, AlertCircle } from "lucide-react";
import { getPersonalProfile } from "../../api/profile.api";
import authStorage from "../../utils/storage";

function formatDisplayDate(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
}
const INITIAL_FORM = {
  fullName: "",
  registerNumber: "",
  email: "",
  countryCode: "+91",
  phone: "",
  department: "",
  classSection: "",
  dob: "",
  gender: "",
  bio: "",
};

const PersonalInformationCard = () => {
  const [form, setForm] = useState(INITIAL_FORM);
  const [originalForm, setOriginalForm] = useState(INITIAL_FORM);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState({ type: "", message: "" });

  useEffect(() => {
    let active = true;

    const loadProfile = async () => {
      try {
        setLoading(true);
        const storedUser = authStorage.getItem("user");
        const parsedUser = storedUser ? JSON.parse(storedUser) : null;

        let payload = null;
        try {
          const response = await getPersonalProfile();
          payload = response?.data?.data ?? response?.data ?? response ?? null;
        } catch (err) {
          console.warn("Could not fetch personal profile for Settings:", err);
        }

        const next = {
          fullName: payload?.fullName || parsedUser?.fullName || "",
          registerNumber:
            payload?.registerNumber ||
            payload?.regNo ||
            parsedUser?.registerNumber ||
            "",
          email: payload?.email || parsedUser?.email || "",
          countryCode: payload?.countryCode || "+91",
          phone: payload?.phone || payload?.mobile || parsedUser?.phone || "",
          department:
            (typeof payload?.department === "string"
              ? payload.department
              : payload?.department?.name) ||
            payload?.programme ||
            "",
          classSection: payload?.classSection || payload?.section || "",
          dob: formatDisplayDate(payload?.dob || payload?.dateOfBirth),
          gender: payload?.gender || "",
          bio: payload?.bio || "",
        };

        if (active) {
          setForm(next);
          setOriginalForm(next);
        }
      } catch (error) {
        console.error("Failed to initialize Settings personal info:", error);
      } finally {
        if (active) setLoading(false);
      }
    };

    loadProfile();
    return () => {
      active = false;
    };
  }, []);

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
    if (status.message) setStatus({ type: "", message: "" });
  };

  const handleCancel = () => {
    setForm(originalForm);
    setStatus({ type: "info", message: "Changes discarded." });
  };

  const handleSave = () => {
    if (!form.fullName.trim()) {
      setStatus({ type: "error", message: "Full Name is required." });
      return;
    }
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setStatus({
        type: "error",
        message: "Please enter a valid email address.",
      });
      return;
    }
    setOriginalForm(form);
    setStatus({
      type: "success",
      message:
        "Changes saved locally. Edit full academic/profile records from the Profile page.",
    });
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      {/* Header */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-800">
            Personal Information
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Update your personal details and profile information.
          </p>
        </div>

        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={handleCancel}
            disabled={loading}
            className="min-h-11 flex-1 rounded-lg border border-slate-300 px-4 text-xs font-medium transition hover:bg-slate-50 disabled:opacity-50 sm:flex-none">
            Cancel
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={loading}
            className="min-h-11 flex-1 rounded-lg bg-blue-600 px-4 text-xs font-medium text-white transition hover:bg-blue-700 disabled:opacity-50 sm:flex-none">
            Save Changes
          </button>
        </div>
      </div>

      {/* Status banner */}
      {status.message && (
        <div
          className={`mb-4 flex items-center gap-2 rounded-lg px-3 py-2 text-xs ${
            status.type === "error"
              ? "border border-red-200 bg-red-50 text-red-700"
              : status.type === "success"
                ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border border-slate-200 bg-slate-50 text-slate-600"
          }`}>
          {status.type === "error" ? (
            <AlertCircle size={14} className="shrink-0" />
          ) : (
            <CheckCircle2 size={14} className="shrink-0" />
          )}
          <span>{status.message}</span>
        </div>
      )}

      {loading ? (
        <div className="py-10 text-center text-xs text-slate-500">
          Loading your profile...
        </div>
      ) : (
        <>
          {/* Form */}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {/* Full Name */}
            <div className="min-w-0">
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Full Name
              </label>
              <input
                type="text"
                value={form.fullName}
                onChange={handleChange("fullName")}
                placeholder="Enter full name"
                className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-blue-500"
              />
            </div>

            {/* Register Number */}
            <div className="min-w-0">
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Register Number
              </label>
              <input
                type="text"
                value={form.registerNumber}
                onChange={handleChange("registerNumber")}
                placeholder="Enter register number"
                className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-blue-500"
              />
            </div>

            {/* Email */}
            <div className="min-w-0">
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Email
              </label>
              <input
                type="email"
                value={form.email}
                onChange={handleChange("email")}
                placeholder="Enter email address"
                className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-blue-500"
              />
            </div>

            {/* Phone */}
            <div className="min-w-0">
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Phone Number
              </label>
              <div className="flex gap-2">
                <select
                  value={form.countryCode}
                  onChange={handleChange("countryCode")}
                  className="min-h-11 w-24 shrink-0 rounded-lg border border-slate-300 px-2 text-sm outline-none">
                  <option value="+91">+91</option>
                </select>
                <input
                  type="tel"
                  value={form.phone}
                  onChange={handleChange("phone")}
                  placeholder="Enter phone number"
                  className="min-h-11 min-w-0 flex-1 rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-blue-500"
                />
              </div>
            </div>

            {/* Department */}
            <div className="min-w-0">
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Department
              </label>
              <input
                type="text"
                value={form.department}
                onChange={handleChange("department")}
                placeholder="Department"
                className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-blue-500"
              />
            </div>

            {/* Class */}
            <div className="min-w-0">
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Class &amp; Section
              </label>
              <input
                type="text"
                value={form.classSection}
                onChange={handleChange("classSection")}
                placeholder="Class & section"
                className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-blue-500"
              />
            </div>

            {/* DOB */}
            <div className="min-w-0">
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Date of Birth
              </label>
              <div className="relative">
                <CalendarDays
                  size={16}
                  className="absolute left-3 top-3 text-slate-400"
                />
                <input
                  type="text"
                  value={form.dob}
                  onChange={handleChange("dob")}
                  placeholder="DD MMM YYYY"
                  className="min-h-11 w-full rounded-lg border border-slate-300 pl-10 pr-3 text-sm outline-none focus:border-blue-500"
                />
              </div>
            </div>

            {/* Gender */}
            <div className="min-w-0">
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Gender
              </label>
              <select
                value={form.gender}
                onChange={handleChange("gender")}
                className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-blue-500">
                <option value="">Select gender</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          {/* Bio */}
          <div className="mt-5">
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Bio
            </label>
            <textarea
              rows={4}
              maxLength={200}
              value={form.bio}
              onChange={handleChange("bio")}
              placeholder="Write a short bio..."
              className="w-full resize-none rounded-lg border border-slate-300 p-3 text-sm outline-none focus:border-blue-500"
            />
            <div className="mt-1 text-right text-[11px] text-slate-400">
              {form.bio.length}/200
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default PersonalInformationCard;
