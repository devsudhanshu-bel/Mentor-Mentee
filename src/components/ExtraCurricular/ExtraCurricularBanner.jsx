import React from "react";
import banner from "../../assets/extra-curricular.webp";

const ExtraCurricularBanner = () => {
  return (
    <div className="hidden w-full min-w-0 md:block">
      <img
        src={banner}
        alt="Extra Curricular Banner"
        className="h-auto max-h-[220px] w-full rounded-xl object-cover object-left lg:max-h-[260px] lg:rounded-2xl"
      />
    </div>
  );
};

export default ExtraCurricularBanner;