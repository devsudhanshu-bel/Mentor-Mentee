import React from "react";
import UploadPanel from "../common/UploadPanel";

const UploadCertificateCard = ({ onUploadClick }) => (
  <UploadPanel
    title="Upload New Certificate"
    prompt="Upload your certificate"
    description="Add a course, professional, or learning certificate."
    formats="PDF, JPG, PNG"
    maxSize="10 MB"
    onUploadClick={onUploadClick}
  />
);

export default UploadCertificateCard;
