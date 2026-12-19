import { useCallback, useEffect, useState } from "react";
import {
  Mail,
  MapPin,
  Phone,
  Save,
  Users,
  Pencil,
} from "lucide-react";

import {
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString,
} from "libphonenumber-js/max";
import api from "../../api/axios";

const phoneFields = [
  "personalMobile",
  "alternateMobile",
  "whatsappNumber",
];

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

const isValidGmailAddress = (value) =>
  !value ||
  (typeof value === "string" &&
    /^[a-z\d]+(?:[.+][a-z\d]+)*@gmail\.com$/i.test(value.trim()));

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

const ContactDetailsCard = () => {

  //--------------------------------------------------
  // Contact Details State
  //--------------------------------------------------

  const [contactData, setContactData] = useState({

    // Address

    permanentAddress: "",
    currentAddress: "",
    addressType: "",
    durationAtCurrentAddress: "",

    // Contact

    personalMobile: "",
    alternateMobile: "",
    personalEmail: "",
    alternateEmail: "",

    // Social

    whatsappNumber: "",
    telegramUsername: "",
    linkedInProfile: "",
    githubProfile: "",

    // Preferences

    preferredContactMethod: "",
    preferredContactTime: "",
    communicationEmailPreference: "",
    allowWhatsappCommunication: false,

  });

  const [sameAsCurrentAddress, setSameAsCurrentAddress] =
    useState(false);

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
    personalMobile: { value: "", country: "IN" },
    alternateMobile: { value: "", country: "IN" },
    whatsappNumber: { value: "", country: "IN" },
  });

  const [fieldErrors, setFieldErrors] = useState({});

  const [saveError, setSaveError] = useState("");

  //--------------------------------------------------
  // Fetch Contact Details
  //--------------------------------------------------

  const fetchContactDetails = useCallback(async () => {

    try {

      const response =
        await api.get(
          "/mentee/profile/contact"
        );

      if (response.data.data) {

        const data = response.data.data;
        setContactData(data);
        setSameAsCurrentAddress(
          Boolean(
            data.currentAddress &&
              data.currentAddress === data.permanentAddress,
          ),
        );
        setPhoneInputs(
          Object.fromEntries(
            phoneFields.map((field) => [
              field,
              getPhoneInputState(data[field]),
            ]),
          ),
        );
        setFieldErrors({});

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
    fetchContactDetails();
  }, [fetchContactDetails]);

  //--------------------------------------------------
  // Handle Change
  //--------------------------------------------------

  const handleChange = (e) => {

    const {
      name,
      value,
      type,
      checked,
    } = e.target;

    const updatedValue = type === "checkbox" ? checked : value;
    setContactData((prev) => ({
      ...prev,
      [name]: updatedValue,
      ...(name === "currentAddress" && sameAsCurrentAddress
        ? { permanentAddress: updatedValue }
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

    for (const field of phoneFields) {
      const result = normalizePhoneNumber(phoneInputs[field]);
      if (!result.valid) {
        errors[field] =
          "Enter a valid phone number for the selected country.";
      } else {
        normalizedPhones[field] = result.value || null;
      }
    }

    if (!isValidGmailAddress(contactData.personalEmail || "")) {
      errors.personalEmail = "Enter a valid Gmail address.";
    }

    setFieldErrors(errors);
    setSaveError("");
    if (Object.keys(errors).length > 0) {
      return;
    }

    const payload = {
      ...contactData,
      ...normalizedPhones,
      personalEmail: contactData.personalEmail?.trim() || null,
    };

    try {

      if (profileExists) {

        await api.put(
          "/mentee/profile/contact",
          payload
        );

      } else {

        await api.post(
          "/mentee/profile/contact",
          payload
        );

        setProfileExists(true);

      }

      setIsEditing(false);

      fetchContactDetails();

    } catch (error) {

      console.error(error);
      setSaveError(
        error.response?.data?.message ||
          "Unable to save contact details. Please try again.",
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

          <Mail
            size={18}
            className="text-blue-600"
          />

          <h2 className="text-lg font-semibold text-blue-600">

            Contact Details

          </h2>

        </div>

        <p className="text-[13px] text-slate-500 mt-1">

          Manage your contact information

        </p>

      </div>

      {/* ================= Top Cards ================= */}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">

        {/* ================= Address ================= */}

        <div className="border border-slate-200 rounded-2xl p-4">

          <div className="flex items-center gap-2 mb-4">

            <MapPin
              size={17}
              className="text-blue-600"
            />

            <h3 className="text-base font-semibold text-blue-600">

              Address Details

            </h3>

          </div>
          {/* ================= Current Address ================= */}

          <div className="mt-4">

            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Current Address
            </label>

            <textarea rows={3}
              rows={2}
              name="currentAddress"
              value={contactData.currentAddress || ""}
              onChange={handleChange}
              disabled={profileExists && !isEditing}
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

          </div>

          {/* ================= Same as Current ================= */}

          <div className="mt-3">

            <label className="flex items-center gap-2 text-[12px] text-slate-600">

              <input
                type="checkbox"
                disabled={profileExists && !isEditing}
                checked={sameAsCurrentAddress}
                onChange={(e) => {
                  const isChecked = e.target.checked;
                  setSameAsCurrentAddress(isChecked);
                  if (isChecked) {
                    setContactData((prev) => ({
                      ...prev,
                      permanentAddress: prev.currentAddress,
                    }));
                  }
                }}
                className="w-4 h-4 accent-blue-600"
              />

              Same as Current Address

            </label>

          </div>

          {/* ================= Permanent Address ================= */}

          <div className="mt-4">

            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Permanent Address
            </label>

            <textarea rows={3}
              rows={2}
              name="permanentAddress"
              value={contactData.permanentAddress || ""}
              onChange={handleChange}
              disabled={
                sameAsCurrentAddress || (profileExists && !isEditing)
              }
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

          </div>

          {/* ================= Bottom ================= */}

          <div className="grid grid-cols-1 gap-4 mt-4 sm:grid-cols-2">

            {/* Address Type */}

            <div>

              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Address Type
              </label>

              <select
                name="addressType"
                value={contactData.addressType || ""}
                onChange={handleChange}
                disabled={profileExists && !isEditing}
                className="
                  w-full
                  min-h-11
                  rounded-lg
                  border
                  border-slate-200
                  px-3
                  text-[13px]
                  outline-none
                  focus:border-blue-500
                  disabled:bg-slate-50
                "
              >
                <option value="">
                  Select Address Type
                </option>

                <option value="HOME">
                  Home
                </option>

                <option value="HOSTEL">
                  Hostel
                </option>

                <option value="RENTED">
                  Rented
                </option>

                <option value="OTHER">
                  Other
                </option>

              </select>

            </div>

            {/* Duration */}

            <div>

              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Duration at Current Address
              </label>

              <input
                type="text"
                name="durationAtCurrentAddress"
                value={
                  contactData.durationAtCurrentAddress || ""
                }
                onChange={handleChange}
                disabled={profileExists && !isEditing}
                placeholder="Eg. Since July 2023"
                className="
                  w-full
                  min-h-11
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

          </div>

        </div>
                {/* ================= Contact Information ================= */}

        <div className="border border-slate-200 rounded-2xl p-4">

          <div className="flex items-center gap-2 mb-4">

            <Phone
              size={17}
              className="text-blue-600"
            />

            <h3 className="text-base font-semibold text-blue-600">
              Contact Information
            </h3>

          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">

            {/* Personal Mobile */}

            <PhoneNumberField
              label="Personal Mobile Number"
              name="personalMobile"
              phone={phoneInputs.personalMobile}
              onChange={(value) =>
                handlePhoneChange("personalMobile", value)
              }
              disabled={profileExists && !isEditing}
              error={fieldErrors.personalMobile}
            />

            {/* Alternate Mobile */}

            <PhoneNumberField
              label="Alternate Mobile Number"
              name="alternateMobile"
              phone={phoneInputs.alternateMobile}
              onChange={(value) =>
                handlePhoneChange("alternateMobile", value)
              }
              disabled={profileExists && !isEditing}
              error={fieldErrors.alternateMobile}
            />

            {/* Personal Email */}

            <div>

              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Personal Email
              </label>

              <input
                type="email"
                name="personalEmail"
                value={contactData.personalEmail || ""}
                onChange={handleChange}
                disabled={profileExists && !isEditing}
                aria-invalid={Boolean(fieldErrors.personalEmail)}
                aria-describedby={
                  fieldErrors.personalEmail
                    ? "personalEmail-error"
                    : undefined
                }
                className="
                  w-full
                  min-h-11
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
              {fieldErrors.personalEmail && (
                <p
                  id="personalEmail-error"
                  role="alert"
                  className="mt-1 text-[11px] text-red-600"
                >
                  {fieldErrors.personalEmail}
                </p>
              )}

            </div>

            {/* Alternate Email */}

            <div>

              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Alternate Email
              </label>

              <input
                type="email"
                name="alternateEmail"
                value={contactData.alternateEmail || ""}
                onChange={handleChange}
                disabled={profileExists && !isEditing}
                className="
                  w-full
                  min-h-11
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

            {/* WhatsApp */}

            <PhoneNumberField
              label="WhatsApp Number"
              name="whatsappNumber"
              phone={phoneInputs.whatsappNumber}
              onChange={(value) =>
                handlePhoneChange("whatsappNumber", value)
              }
              disabled={profileExists && !isEditing}
              error={fieldErrors.whatsappNumber}
            />

            {/* Telegram */}

            <div>

              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Telegram Username
              </label>

              <input
                type="text"
                name="telegramUsername"
                value={contactData.telegramUsername || ""}
                onChange={handleChange}
                disabled={profileExists && !isEditing}
                placeholder="@username"
                className="
                  w-full
                  min-h-11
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

            {/* LinkedIn */}

            <div>

              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                LinkedIn Profile
              </label>

              <input
                type="text"
                name="linkedInProfile"
                value={contactData.linkedInProfile || ""}
                onChange={handleChange}
                disabled={profileExists && !isEditing}
                placeholder="https://linkedin.com/in/..."
                className="
                  w-full
                  min-h-11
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

            {/* GitHub */}

            <div>

              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                GitHub Profile
              </label>

              <input
                type="text"
                name="githubProfile"
                value={contactData.githubProfile || ""}
                onChange={handleChange}
                disabled={profileExists && !isEditing}
                placeholder="https://github.com/username"
                className="
                  w-full
                  min-h-11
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

          </div>

        </div>

      </div>
            {/* ================= Additional Contact ================= */}

      <div className="mt-4 border border-slate-200 rounded-2xl p-4">

        <div className="flex items-center gap-2 mb-4">

          <Users
            size={17}
            className="text-blue-600"
          />

          <h3 className="text-base font-semibold text-blue-600">

            Additional Contact

          </h3>

        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">

          {/* Preferred Contact Method */}

          <div>

            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Preferred Contact Method
            </label>

            <select
              name="preferredContactMethod"
              value={contactData.preferredContactMethod || ""}
              onChange={handleChange}
              disabled={profileExists && !isEditing}
              className="
                w-full
                min-h-11
                rounded-lg
                border
                border-slate-200
                px-3
                text-[13px]
                outline-none
                focus:border-blue-500
                disabled:bg-slate-50
              "
            >
              <option value="">
                Select Method
              </option>

              <option value="MOBILE">
                Mobile
              </option>

              <option value="EMAIL">
                Email
              </option>

              <option value="WHATSAPP">
                WhatsApp
              </option>

            </select>

          </div>

          {/* Preferred Contact Time */}

          <div>

            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Preferred Contact Time
            </label>

            <input
              type="text"
              name="preferredContactTime"
              value={contactData.preferredContactTime || ""}
              onChange={handleChange}
              disabled={profileExists && !isEditing}
              placeholder="Eg. 6 PM - 9 PM"
              className="
                w-full
                min-h-11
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

          {/* Communication Email Preference */}

          <div>

            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Communication Email Preference
            </label>

            <select
              name="communicationEmailPreference"
              value={
                contactData.communicationEmailPreference || ""
              }
              onChange={handleChange}
              disabled={profileExists && !isEditing}
              className="
                w-full
                min-h-11
                rounded-lg
                border
                border-slate-200
                px-3
                text-[13px]
                outline-none
                focus:border-blue-500
                disabled:bg-slate-50
              "
            >
              <option value="">
                Select Email
              </option>

              <option value="PERSONAL_EMAIL">
                Personal Email
              </option>

              <option value="UNIVERSITY_EMAIL">
                University Email
              </option>

            </select>

          </div>

          {/* Allow WhatsApp Communication */}

          <div>

            <label className="block text-[11px] font-medium text-slate-600 mb-2">
              Allow Communication on WhatsApp
            </label>

            <div className="flex items-center min-h-11">

              <label className="flex items-center cursor-pointer">

                <input
                  type="checkbox"
                  name="allowWhatsappCommunication"
                  checked={
                    contactData.allowWhatsappCommunication
                  }
                  onChange={handleChange}
                  disabled={profileExists && !isEditing}
                  className="sr-only"
                />

                <div
                  className={`
                    relative
                    w-11
                    h-6
                    rounded-full
                    transition-colors
                    ${
                      contactData.allowWhatsappCommunication
                        ? "bg-blue-600"
                        : "bg-slate-300"
                    }
                    ${
                      profileExists && !isEditing
                        ? "opacity-70"
                        : ""
                    }
                  `}
                >

                  <span
                    className={`
                      absolute
                      top-0.5
                      h-5
                      w-5
                      rounded-full
                      bg-white
                      shadow
                      transition-all
                      ${
                        contactData.allowWhatsappCommunication
                          ? "right-0.5"
                          : "left-0.5"
                      }
                    `}
                  />

                </div>

              </label>

            </div>

          </div>

        </div>
                {/* ================= Footer ================= */}

        <div className="mt-5">

          {saveError && (
            <p role="alert" className="mb-3 text-right text-[12px] text-red-600">
              {saveError}
            </p>
          )}

          <div className="flex flex-wrap justify-end gap-3">

          {profileExists ? (

            isEditing ? (

              <><button type="button" onClick={() => { setIsEditing(false); setSaveError(""); fetchContactDetails(); }} className="min-h-11 rounded-lg border border-slate-300 px-4 text-sm text-slate-700 hover:bg-slate-50">Cancel</button><button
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

    </div>

  );

};

export default ContactDetailsCard;