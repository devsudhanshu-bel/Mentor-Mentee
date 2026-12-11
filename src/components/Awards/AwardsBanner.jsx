import React from "react";
import banner from "../../assets/awards.webp";

const AwardsBanner = () => {
  return (
    <div className="hidden w-full min-w-0 md:block">
      <img
        src={banner}
        alt="Awards & Achievements Banner"
        className="h-auto max-h-[220px] w-full rounded-xl object-cover lg:max-h-[260px] lg:rounded-2xl"
      />
    </div>
  );
};

export default AwardsBanner;