import React from "react";

import logo from "../../assets/logo.png";
import illustration from "../../assets/login-illustration.webp";

const LeftCard = () => {
  return (
    <div className="relative flex w-full items-center bg-[#F5F9FF] lg:flex-col lg:items-start">
      {/* Logo */}
      <div className="relative z-20 px-5 py-3 lg:px-8">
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
        className="pointer-events-none hidden h-auto w-full select-none object-contain object-top lg:block"
      />
    </div>
  );
};

export default LeftCard;