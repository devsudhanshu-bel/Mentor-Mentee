import React from "react";
import UploadPanel from "../common/UploadPanel";

const UploadCoCurricularCard = ({ onUploadClick, disabled = false }) => (
  <UploadPanel
    title="Upload Co-Curricular Activity"
    prompt="Upload your certificate or activity document"
    description="Certificates, participation records, and activity reports."
    formats="PDF, DOC, DOCX, PPT, PPTX, JPG, PNG"
    maxSize="10 MB"
    onUploadClick={onUploadClick}
    disabled={disabled}
  />
);

export default UploadCoCurricularCard;
