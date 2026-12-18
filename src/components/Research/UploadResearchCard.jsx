import React from "react";
import UploadPanel from "../common/UploadPanel";

const UploadResearchCard = ({ onUploadClick }) => (
  <UploadPanel
    title="Upload Research Work"
    prompt="Upload a research paper, presentation, or report"
    description="Choose a file to add it to your research portfolio."
    formats="PDF, DOC, DOCX, PPT, PPTX"
    maxSize="10 MB"
    onUploadClick={onUploadClick}
    onDrop={onUploadClick}
  />
);

export default UploadResearchCard;
