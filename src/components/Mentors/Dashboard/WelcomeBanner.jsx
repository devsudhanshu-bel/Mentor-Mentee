
import React, { useEffect, useState } from "react";

import banner from "../../../assets/banner.png";
import api from "../../../api/axios";

import authStorage from "../../../utils/storage";
/* ==========================================================
   MENTOR WELCOME BANNER
========================================================== */

const WelcomeBanner = ({ mentorName = "" }) => {
  const [displayName, setDisplayName] = useState(
    mentorName?.trim() || ""
  );

  /* ========================================================
     LOAD AUTHENTICATED MENTOR NAME

     Uses the same logic as MentorHeader:
     1. Read the logged-in user from localStorage.
     2. Fetch the mentor dashboard banner API.
     3. Prefer the actual name returned by the API.
  ======================================================== */

  useEffect(() => {
    let cancelled = false;

    const loadMentorName = async () => {
      let storedName = "";

      try {
        const storedUser = JSON.parse(
          authStorage.getItem("user") || "{}"
        );

        storedName =
          storedUser.fullName ||
          storedUser.name ||
          "";

        if (!cancelled && storedName.trim()) {
          setDisplayName(storedName.trim());
        }
      } catch (error) {
        console.error(
          "Unable to read mentor name from storage:",
          error
        );
      }

      try {
        const response = await api.get(
          "/mentor/dashboard/banner"
        );

        const teacher = response.data?.data;

        if (cancelled || !teacher) return;

        const actualName =
          teacher.fullName ||
          teacher.name ||
          storedName ||
          mentorName ||
          "";

        if (actualName.trim()) {
          setDisplayName(actualName.trim());
        }
      } catch (error) {
        console.error(
          "Unable to fetch mentor name for welcome banner:",
          error.response?.data?.message || error.message
        );

        if (!cancelled) {
          setDisplayName(
            storedName.trim() ||
              mentorName?.trim() ||
              ""
          );
        }
      }
    };

    loadMentorName();

    return () => {
      cancelled = true;
    };
  }, [mentorName]);

  /* ========================================================
     TIME-BASED GREETING
  ======================================================== */

  const hour = new Date().getHours();

  const greeting =
    hour < 12
      ? "Good Morning"
      : hour < 17
        ? "Good Afternoon"
        : "Good Evening";

  return (
    <div className="
        relative hidden sm:block
        w-full min-w-0
        h-[135px]
        md:h-[150px]
        lg:h-[155px]
        xl:h-[165px]
        overflow-hidden
        rounded-2xl xl:rounded-3xl
        border border-slate-200
        shadow-sm
      ">
      <img
        src={banner}
        alt=""
        aria-hidden="true"
        className="
          absolute inset-0
          h-full w-full
          object-cover object-center
        "
      />

      <div className="
        absolute inset-0
        bg-gradient-to-r
        from-white/90
        via-white/40
        to-transparent
      " />

      <div className="
        relative z-10
        flex h-full
        flex-col justify-center
        px-5
        md:px-7
        lg:px-8
        xl:px-9
      ">
        <p className="
          mb-1
          text-sm
          md:text-[15px]
          lg:text-base
          text-slate-700
        ">
          {greeting},
        </p>

        <h1 className="
          text-xl
          md:text-2xl
          lg:text-[28px]
          xl:text-[30px]
          font-bold
          leading-tight
          text-slate-900
          break-words
        ">
          {displayName || "Mentor"}! 👋
        </h1>

        <p className="
          mt-2
          text-[11px]
          md:text-xs
          lg:text-[13px]
          xl:text-[14px]
          text-slate-600
        ">
          Welcome back! Keep inspiring, guiding, and helping students grow.
        </p>
      </div>
    </div>
  );
};

export default WelcomeBanner;
