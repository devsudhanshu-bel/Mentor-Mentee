import React from "react";

import logo from "../../assets/logo.png";
import illustration from "../../assets/login-illustration.webp";

const LeftCard = () => {
  return (
    <div className="relative flex w-full items-center bg-[#F5F9FF] sm:block sm:h-full sm:min-h-0 sm:overflow-hidden">
      {/* Logo */}
      <div className="relative z-20 sm:absolute sm:left-6 sm:top-1/2 sm:-translate-y-1/2 xl:left-[42px] xl:top-[18px] xl:translate-y-0">
        <img
          src={logo}
          alt="CHRIST University"
          className="h-10 w-auto max-w-[180px] select-none object-contain sm:h-11 xl:h-[54px] xl:max-w-[172px]"
          draggable={false}
        />
      </div>

      {/* Illustration: shown only in the tablet and desktop panel */}
      <img
        src={illustration}
        alt="Mentor Mentee Illustration"
        draggable={false}
        className="pointer-events-none absolute left-0 top-0 hidden h-auto w-full select-none object-contain object-top min-[641px]:block"
      />
    </div>
  );
};

export default LeftCard;