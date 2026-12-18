import React from "react";
import UploadPanel from "../common/UploadPanel";

const UploadDocumentCard = ({ onUploadClick }) => (
  <UploadPanel
    title="Upload New Document"
    prompt="Add a document to your portfolio"
    description="Choose a file to keep your academic records up to date."
    buttonLabel="Choose File"
    formats="PDF, DOC, DOCX, XLS, XLSX, PPT, ZIP, JPG, PNG"
    maxSize="10 MB"
    onUploadClick={onUploadClick}
  />
);

export default UploadDocumentCard;
