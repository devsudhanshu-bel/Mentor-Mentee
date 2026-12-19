import { useCallback, useEffect, useState } from "react";
import {
  Users,
  UserRound,
  Info,
  Save,
  Pencil,
} from "lucide-react";

import {
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString,
} from "libphonenumber-js/max";
import api from "../../api/axios";

const phoneFields = [
  "fatherPhone",
  "motherPhone",
  "guardianPhone",
  "guardianAlternatePhone",
];
const addressFields = [
  "fatherAddress",
  "fatherWorkAddress",
  "motherAddress",
  "motherWorkAddress",
];
const ADDRESS_MAX_LENGTH = 300;

const countryNames = new Intl.DisplayNames(["en"], {
  type: "region",
});

const countryOptions = getCountries()
  .map((country) => ({
    code: country,
    name: countryNames.of(country) || country,
    callingCode: getCountryCallingCode(country),
  }))
  .sort((first, second) => first.name.localeCompare(second.name));

const getPhoneInputState = (value) => {
  const rawValue = value ?? "";
  const parsedNumber =
    typeof rawValue === "string"
      ? rawValue.startsWith("+")
        ? parsePhoneNumberFromString(rawValue)
        : parsePhoneNumberFromString(rawValue, "IN")
      : undefined;

  if (parsedNumber?.isValid() && parsedNumber.country) {
    return {
      value: parsedNumber.nationalNumber,
      country: parsedNumber.country,
    };
  }

  return {
    value: rawValue,
    country: "IN",
  };
};

const normalizePhoneNumber = ({ value, country }) => {
  if (!value) {
    return { valid: true, value: "" };
  }

  if (!/^\d+$/.test(value)) {
    return { valid: false, value: "" };
  }

  const phoneNumber = parsePhoneNumberFromString(value, country);
  if (
    !phoneNumber?.isValid() ||
    phoneNumber.country !== country
  ) {
    return { valid: false, value: "" };
  }

  return { valid: true, value: phoneNumber.number };
};

const AddressField = ({
  label,
  name,
  value,
  onChange,
  disabled,
  error,
}) => (
  <div className="sm:col-span-2">
    <label
      className="block text-[11px] font-medium text-slate-600 mb-1"
      htmlFor={name}
    >
      {label}
    </label>
    <textarea rows={3}
      id={name}
      rows={2}
      name={name}
      value={value || ""}
      onChange={onChange}
      disabled={disabled}
      maxLength={ADDRESS_MAX_LENGTH}
      aria-invalid={Boolean(error)}
      aria-describedby={`${name}-counter${error ? ` ${name}-error` : ""}`}
      className="
        w-full
        rounded-lg
        border
        border-slate-200
        px-3
        py-2
        text-[13px]
        resize-none
        outline-none
        focus:border-blue-500
        disabled:bg-slate-50
      "
    />
    <div className="mt-1 flex justify-between text-[11px]">
      {error ? (
        <p id={`${name}-error`} role="alert" className="text-red-600">
          {error}
        </p>
      ) : (
        <span />
      )}
      <span
        id={`${name}-counter`}
        className={
          value?.length > ADDRESS_MAX_LENGTH
            ? "text-red-600"
            : "text-slate-500"
        }
      >
        {value?.length || 0}/{ADDRESS_MAX_LENGTH}
      </span>
    </div>
  </div>
);

const PhoneNumberField = ({
  label,
  name,
  phone,
  onChange,
  disabled,
  error,
}) => (
  <div className="min-w-0">
    <label
      className="block text-[11px] font-medium text-slate-600 mb-1"
      htmlFor={name}
    >
      {label}
    </label>
    <div className="flex min-w-0 gap-1">
      <div
        className={`relative flex min-h-11 w-24 shrink-0 items-center rounded-lg border border-slate-200 px-2 text-[11px] outline-none focus-within:border-blue-500  ${
          disabled ? "bg-slate-50" : "bg-white"
        }`}
      >
        <select
          aria-label={`${label} country code`}
          value={phone.country}
          onChange={(event) =>
            onChange({ ...phone, country: event.target.value })
          }
          disabled={disabled}
          className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
        >
          {countryOptions.map(({ code, name: countryName, callingCode }) => (
            <option key={code} value={code}>
              {countryName} (+{callingCode})
            </option>
          ))}
        </select>
        <span className="pointer-events-none">
          +{getCountryCallingCode(phone.country)}
        </span>
        <span className="pointer-events-none absolute right-2 top-1/2 h-1.5 w-1.5 -translate-y-1/2 rotate-45 border-b border-r border-slate-500" />
      </div>
      <input
        id={name}
        name={name}
        type="tel"
        inputMode="numeric"
        value={phone.value}
        onChange={(event) =>
          onChange({
            ...phone,
            value: event.target.value.replace(/\D/g, ""),
          })
        }
        disabled={disabled}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${name}-error` : undefined}
        className="
          min-h-11
          min-w-0
          flex-1
          rounded-lg
          border
          border-slate-200
          px-3
          text-[13px]
          outline-none
          focus:border-blue-500
          disabled:bg-slate-50
        "
      />
    </div>
    {error && (
      <p id={`${name}-error`} role="alert" className="mt-1 text-[11px] text-red-600">
        {error}
      </p>
    )}
  </div>
);

const ParentGuardianCard = () => {

  //--------------------------------------------------
  // Parent Details State
  //--------------------------------------------------

  const [parentData, setParentData] = useState({

    // Father

    fatherName: "",
    fatherOccupation: "",
    fatherCompany: "",
    fatherAnnualIncome: "",
    fatherQualification: "",
    fatherEmail: "",
    fatherPhone: "",
    fatherAddress: "",
    fatherWorkAddress: "",

    // Mother

    motherName: "",
    motherOccupation: "",
    motherCompany: "",
    motherQualification: "",
    motherAnnualIncome: "",
    motherEmail: "",
    motherPhone: "",
    motherAddress: "",
    motherWorkAddress: "",

    // Guardian

    guardianName: "",
    guardianRelationship: "",
    guardianPhone: "",
    guardianAlternatePhone: "",

  });

  //--------------------------------------------------
  // UI State
  //--------------------------------------------------

  const [loading, setLoading] =
    useState(true);

  const [profileExists, setProfileExists] =
    useState(false);

  const [isEditing, setIsEditing] =
    useState(false);

  const [phoneInputs, setPhoneInputs] = useState({
    fatherPhone: { value: "", country: "IN" },
    motherPhone: { value: "", country: "IN" },
    guardianPhone: { value: "", country: "IN" },
    guardianAlternatePhone: { value: "", country: "IN" },
  });

  const [sameAsFatherAddress, setSameAsFatherAddress] =
    useState(false);

  const [fieldErrors, setFieldErrors] = useState({});

  const [saveError, setSaveError] = useState("");

  //--------------------------------------------------
  // Fetch Parent Details
  //--------------------------------------------------

  const fetchParentDetails = useCallback(async () => {

    try {

      const response =
        await api.get(
          "/mentee/profile/parent"
        );

      if (response.data.data) {

        const data = response.data.data;
        setParentData(data);
        setPhoneInputs(
          Object.fromEntries(
            phoneFields.map((field) => [
              field,
              getPhoneInputState(data[field]),
            ]),
          ),
        );
        setSameAsFatherAddress(
          Boolean(
            data.fatherAddress &&
              data.fatherAddress === data.motherAddress,
          ),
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

  }, []);

  //--------------------------------------------------
  // Initial Load
  //--------------------------------------------------

  useEffect(() => {
    // The async fetch updates state after the request resolves, not during this effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchParentDetails();
  }, [fetchParentDetails]);

  //--------------------------------------------------
  // Handle Change
  //--------------------------------------------------

  const handleChange = (e) => {

    const { name, value } = e.target;

    setParentData((prev) => ({
      ...prev,
      [name]: value,
      ...(name === "fatherAddress" && sameAsFatherAddress
        ? { motherAddress: value }
        : {}),
    }));

    setFieldErrors((prev) => {
      if (!prev[name]) {
        return prev;
      }

      const nextErrors = { ...prev };
      delete nextErrors[name];
      return nextErrors;
    });
    setSaveError("");

  };

  const handlePhoneChange = (name, value) => {
    setPhoneInputs((prev) => ({
      ...prev,
      [name]: value,
    }));
    setFieldErrors((prev) => {
      if (!prev[name]) {
        return prev;
      }

      const nextErrors = { ...prev };
      delete nextErrors[name];
      return nextErrors;
    });
    setSaveError("");

  };

  //--------------------------------------------------
  // Save
  //--------------------------------------------------

  const handleSave = async () => {

    const errors = {};
    const normalizedPhones = {};

    for (const field of addressFields) {
      if ((parentData[field] || "").length > ADDRESS_MAX_LENGTH) {
        errors[field] = "Address must not exceed 300 characters.";
      }
    }

    for (const field of phoneFields) {
      const result = normalizePhoneNumber(phoneInputs[field]);
      if (!result.valid) {
        errors[field] =
          "Enter a valid phone number for the selected country.";
      } else {
        normalizedPhones[field] = result.value || null;
      }
    }

    setFieldErrors(errors);
    setSaveError("");
    if (Object.keys(errors).length > 0) {
      return;
    }

    const payload = {
      ...parentData,
      ...normalizedPhones,
    };

    try {

      if (profileExists) {

        await api.put(
          "/mentee/profile/parent",
          payload
        );

      } else {

        await api.post(
          "/mentee/profile/parent",
          payload
        );

        setProfileExists(true);

      }

      setIsEditing(false);

      fetchParentDetails();

    } catch (error) {

      console.error(error);
      setSaveError(
        error.response?.data?.message ||
          "Unable to save parent details. Please try again.",
      );

    }

  };

  //--------------------------------------------------
  // Edit
  //--------------------------------------------------

  const handleEdit = () => {

    setIsEditing(true);
    setSaveError("");

  };

  //--------------------------------------------------
  // Loading
  //--------------------------------------------------

  if (loading) {

    return (
      <div className="min-w-0">
        Loading...
      </div>
    );

  }

  return (

    <div className="min-w-0">

      {/* ================= Header ================= */}

      <div className="mb-4">

        <div className="flex items-center gap-2">

          <Users
            size={18}
            className="text-blue-600"
          />

          <h2 className="text-lg font-semibold text-blue-600">

            Parent / Guardian Details

          </h2>

        </div>

        <p className="text-[13px] text-slate-500 mt-1">

          Enter your parent / guardian details

        </p>

      </div>

      {/* ================= Parent Cards ================= */}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">

        {/* ================= Father Details ================= */}

        <div className="border border-slate-200 rounded-2xl p-4">

          <div className="flex items-center gap-2 mb-4">

            <UserRound
              size={17}
              className="text-blue-600"
            />

            <h3 className="text-base font-semibold text-blue-600">

              Father Details

            </h3>

          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {/* ================= Father Name ================= */}

            <div>

              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Full Name
              </label>

              <input
                type="text"
                name="fatherName"
                value={parentData.fatherName || ""}
                onChange={handleChange}
                disabled={profileExists && !isEditing}
                className="w-full min-h-11 px-3 rounded-lg border border-slate-200 text-[13px] outline-none focus:border-blue-500 disabled:bg-slate-50"
              />

            </div>

            {/* ================= Occupation ================= */}

            <div>

              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Occupation
              </label>

              <input
                type="text"
                name="fatherOccupation"
                value={parentData.fatherOccupation || ""}
                onChange={handleChange}
                disabled={profileExists && !isEditing}
                className="w-full min-h-11 px-3 rounded-lg border border-slate-200 text-[13px] outline-none focus:border-blue-500 disabled:bg-slate-50"
              />

            </div>

            {/* ================= Company ================= */}

            <div>

              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Organization / Company
              </label>

              <input
                type="text"
                name="fatherCompany"
                value={parentData.fatherCompany || ""}
                onChange={handleChange}
                disabled={profileExists && !isEditing}
                className="w-full min-h-11 px-3 rounded-lg border border-slate-200 text-[13px] outline-none focus:border-blue-500 disabled:bg-slate-50"
              />

            </div>

            {/* ================= Annual Income ================= */}

            <div>

              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Annual Income
              </label>

              <input
                type="text"
                name="fatherAnnualIncome"
                value={parentData.fatherAnnualIncome || ""}
                onChange={handleChange}
                disabled={profileExists && !isEditing}
                className="w-full min-h-11 px-3 rounded-lg border border-slate-200 text-[13px] outline-none focus:border-blue-500 disabled:bg-slate-50"
              />

            </div>

            {/* ================= Email ================= */}

            <div>

              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Email
              </label>

              <input
                type="email"
                name="fatherEmail"
                value={parentData.fatherEmail || ""}
                onChange={handleChange}
                disabled={profileExists && !isEditing}
                className="w-full min-h-11 px-3 rounded-lg border border-slate-200 text-[13px] outline-none focus:border-blue-500 disabled:bg-slate-50"
              />

            </div>

            {/* ================= Mobile ================= */}

            <PhoneNumberField
              label="Father Mobile Number"
              name="fatherPhone"
              phone={phoneInputs.fatherPhone}
              onChange={(value) => handlePhoneChange("fatherPhone", value)}
              disabled={profileExists && !isEditing}
              error={fieldErrors.fatherPhone}
            />

            {/* ================= Qualification ================= */}

            <div>

              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Education Qualification
              </label>

              <input
                type="text"
                name="fatherQualification"
                value={parentData.fatherQualification || ""}
                onChange={handleChange}
                disabled={profileExists && !isEditing}
                className="w-full min-h-11 px-3 rounded-lg border border-slate-200 text-[13px] outline-none focus:border-blue-500 disabled:bg-slate-50"
              />

            </div>

            <AddressField
              label="Father Address"
              name="fatherAddress"
              value={parentData.fatherAddress}
              onChange={handleChange}
              disabled={profileExists && !isEditing}
              error={fieldErrors.fatherAddress}
            />

            <AddressField
              label="Father Work Address"
              name="fatherWorkAddress"
              value={parentData.fatherWorkAddress}
              onChange={handleChange}
              disabled={profileExists && !isEditing}
              error={fieldErrors.fatherWorkAddress}
            />

          </div>

        </div>
                {/* ================= Mother Details ================= */}

        <div className="border border-slate-200 rounded-2xl p-4">

          <div className="flex items-center gap-2 mb-4">

            <UserRound
              size={17}
              className="text-pink-500"
            />

            <h3 className="text-base font-semibold text-blue-600">
              Mother Details
            </h3>

          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">

            {/* Full Name */}

            <div>

              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Full Name
              </label>

              <input
                type="text"
                name="motherName"
                value={parentData.motherName || ""}
                onChange={handleChange}
                disabled={profileExists && !isEditing}
                className="w-full min-h-11 px-3 rounded-lg border border-slate-200 text-[13px] outline-none focus:border-blue-500 disabled:bg-slate-50"
              />

            </div>

            {/* Occupation */}

            <div>

              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Occupation
              </label>

              <input
                type="text"
                name="motherOccupation"
                value={parentData.motherOccupation || ""}
                onChange={handleChange}
                disabled={profileExists && !isEditing}
                className="w-full min-h-11 px-3 rounded-lg border border-slate-200 text-[13px] outline-none focus:border-blue-500 disabled:bg-slate-50"
              />

            </div>

            {/* Organization / Company */}

            <div>

              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Organization / Company
              </label>

              <input
                type="text"
                name="motherCompany"
                value={parentData.motherCompany || ""}
                onChange={handleChange}
                disabled={profileExists && !isEditing}
                className="w-full min-h-11 px-3 rounded-lg border border-slate-200 text-[13px] outline-none focus:border-blue-500 disabled:bg-slate-50"
              />

            </div>

            {/* Annual Income */}

            <div>

              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Annual Income
              </label>

              <input
                type="text"
                name="motherAnnualIncome"
                value={parentData.motherAnnualIncome || ""}
                onChange={handleChange}
                disabled={profileExists && !isEditing}
                className="w-full min-h-11 px-3 rounded-lg border border-slate-200 text-[13px] outline-none focus:border-blue-500 disabled:bg-slate-50"
              />

            </div>

            {/* Email */}

            <div>

              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Email
              </label>

              <input
                type="email"
                name="motherEmail"
                value={parentData.motherEmail || ""}
                onChange={handleChange}
                disabled={profileExists && !isEditing}
                className="w-full min-h-11 px-3 rounded-lg border border-slate-200 text-[13px] outline-none focus:border-blue-500 disabled:bg-slate-50"
              />

            </div>

            <PhoneNumberField
              label="Mother Mobile Number"
              name="motherPhone"
              phone={phoneInputs.motherPhone}
              onChange={(value) => handlePhoneChange("motherPhone", value)}
              disabled={profileExists && !isEditing}
              error={fieldErrors.motherPhone}
            />

            {/* Qualification */}

            <div>

              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Education Qualification
              </label>

              <input
                type="text"
                name="motherQualification"
                value={parentData.motherQualification || ""}
                onChange={handleChange}
                disabled={profileExists && !isEditing}
                className="w-full min-h-11 px-3 rounded-lg border border-slate-200 text-[13px] outline-none focus:border-blue-500 disabled:bg-slate-50"
              />

            </div>

            <AddressField
              label="Mother Address"
              name="motherAddress"
              value={parentData.motherAddress}
              onChange={handleChange}
              disabled={
                sameAsFatherAddress || (profileExists && !isEditing)
              }
              error={fieldErrors.motherAddress}
            />

            {/* Same as Father Address */}

            <div className="sm:col-span-2">

              <label className="flex items-center gap-2 text-[12px] text-slate-600">

                <input
                  type="checkbox"
                  disabled={profileExists && !isEditing}
                  checked={sameAsFatherAddress}
                  onChange={(e) => {
                    const isChecked = e.target.checked;
                    setSameAsFatherAddress(isChecked);
                    if (isChecked) {
                      setParentData((prev) => ({
                        ...prev,
                        motherAddress: prev.fatherAddress,
                      }));
                    }
                  }}
                  className="w-4 h-4 accent-blue-600"
                />

                Same as Father Address

              </label>

            </div>

            <AddressField
              label="Mother Work Address"
              name="motherWorkAddress"
              value={parentData.motherWorkAddress}
              onChange={handleChange}
              disabled={profileExists && !isEditing}
              error={fieldErrors.motherWorkAddress}
            />

          </div>

        </div>

      </div>
            {/* ================= Other Details ================= */}

      <div className="mt-4 border border-slate-200 rounded-2xl p-4">

        <div className="flex items-center gap-2 mb-4">

          <Info
            size={17}
            className="text-blue-600"
          />

          <h3 className="text-base font-semibold text-blue-600">
            Other Details
          </h3>

        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">

          {/* Guardian Name */}

          <div>

            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Guardian Name
            </label>

            <input
              type="text"
              name="guardianName"
              value={parentData.guardianName || ""}
              onChange={handleChange}
              disabled={profileExists && !isEditing}
              className="w-full min-h-11 rounded-lg border border-slate-200 px-3 text-[13px] outline-none focus:border-blue-500 disabled:bg-slate-50"
            />

          </div>

          {/* Relationship */}

          <div>

            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Relationship with Guardian
            </label>

            <input
              type="text"
              name="guardianRelationship"
              value={parentData.guardianRelationship || ""}
              onChange={handleChange}
              disabled={profileExists && !isEditing}
              className="w-full min-h-11 rounded-lg border border-slate-200 px-3 text-[13px] outline-none focus:border-blue-500 disabled:bg-slate-50"
            />

          </div>

          {/* Guardian Mobile */}

          <PhoneNumberField
            label="Guardian Mobile Number"
            name="guardianPhone"
            phone={phoneInputs.guardianPhone}
            onChange={(value) => handlePhoneChange("guardianPhone", value)}
            disabled={profileExists && !isEditing}
            error={fieldErrors.guardianPhone}
          />

          {/* Alternate Mobile */}

          <PhoneNumberField
            label="Alternate Mobile Number"
            name="guardianAlternatePhone"
            phone={phoneInputs.guardianAlternatePhone}
            onChange={(value) =>
              handlePhoneChange("guardianAlternatePhone", value)
            }
            disabled={profileExists && !isEditing}
            error={fieldErrors.guardianAlternatePhone}
          />

        </div>

        {/* ================= Information ================= */}

        <div
          className="
            mt-4
            flex
            items-center
            gap-2
            rounded-lg
            border
            border-blue-200
            bg-blue-50
            px-3
            py-2
          "
        >

          <Info
            size={15}
            className="text-blue-600 flex-shrink-0"
          />

          <p className="text-[12px] text-blue-700">
            Please ensure the above information is correct and up to date.
            It will be used for all official communications.
          </p>

        </div>

        {/* ================= Footer ================= */}

        {saveError && (
          <p role="alert" className="mt-4 text-right text-[12px] text-red-600">
            {saveError}
          </p>
        )}

        <div className="flex flex-wrap justify-end gap-3 mt-5">

          {profileExists ? (

            isEditing ? (

              <><button type="button" onClick={() => { setIsEditing(false); setSaveError(""); fetchParentDetails(); }} className="min-h-11 rounded-lg border border-slate-300 px-4 text-sm text-slate-700 hover:bg-slate-50">Cancel</button><button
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

                <span>
                  Save Changes
                </span>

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

                <span>
                  Edit Details
                </span>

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

              <span>
                Create Details
              </span>

            </button>

          )}

        </div>

      </div>

    </div>

  );

};

export default ParentGuardianCard;