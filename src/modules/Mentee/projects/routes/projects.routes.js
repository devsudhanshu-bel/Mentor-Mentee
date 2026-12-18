import express from "express";
import StudentProjectsController from "../controllers/projects.controller.js";
import projectSubmissionUpload from "../middleware/projectSubmissionUpload.js";
import { limitUploads } from "../../../../middleware/upload.middleware.js";

const router = express.Router();
router.get("/unread-count", StudentProjectsController.getUnreadCount);
router.get("/", StudentProjectsController.listMyProjects);
router.post("/mark-viewed", StudentProjectsController.markViewed);
router.post("/:projectId/submission", limitUploads, projectSubmissionUpload.single("file"), StudentProjectsController.submitProject);
router.get("/:projectId/messages", StudentProjectsController.getMessages);
router.post("/:projectId/messages", StudentProjectsController.sendMessage);

export default router;
