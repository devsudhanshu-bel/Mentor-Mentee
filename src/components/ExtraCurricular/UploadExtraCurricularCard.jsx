import React from "react";
import UploadPanel from "../common/UploadPanel";

const UploadExtraCurricularCard = ({ onUploadClick }) => (
  <UploadPanel
    title="Upload Extra-Curricular Activity"
    prompt="Upload an activity document"
    description="Add certificates, participation records, or activity reports."
    formats="PDF, DOC, DOCX, PPT, PPTX, JPG, PNG"
    maxSize="10 MB"
    onUploadClick={onUploadClick}
  />
);

export default UploadExtraCurricularCard;
