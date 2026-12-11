import { authenticate } from "../../../middleware/auth.middleware.js";
import { authorize } from "../../../middleware/role.middleware.js";
import { Router } from "express";
import MentorAnnouncementsController from "../controllers/announcements.controller.js";

const router = Router();

// Each mentor router enforces its own auth (independent of mount order).
router.use(authenticate, authorize("MENTOR"));

// GET /api/mentor/announcements
router.get("/", (req, res) =>
  MentorAnnouncementsController.getForMentor(req, res)
);

export default router;
