import React from "react";
import UploadPanel from "../common/UploadPanel";

const UploadAchievementCard = ({ onUploadClick }) => (
  <UploadPanel
    title="Upload Achievement"
    prompt="Add an achievement"
    description="Share your achievement with a certificate or proof."
    buttonLabel="Upload Achievement"
    formats="PDF, JPG, PNG"
    maxSize="10 MB"
    onUploadClick={onUploadClick}
  />
);

export default UploadAchievementCard;
