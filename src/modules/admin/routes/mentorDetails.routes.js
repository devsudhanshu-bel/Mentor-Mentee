import { Router } from "express";

import { authenticate } from "../../../middleware/auth.middleware.js";
import { authorize } from "../../../middleware/role.middleware.js";

import {
  getMentorDetails,
  getMentorAssignedStudents,
  getMentorMeetings,
} from "../controllers/mentorDetails.controller.js";

const router = Router();

// GET /api/admin/mentors/:mentorId
router.get("/mentors/:mentorId", authenticate, authorize("ADMIN", "SYSTEM_ADMIN"), getMentorDetails);

// GET /api/admin/mentors/:mentorId/students
router.get(
  "/mentors/:mentorId/students", authenticate, authorize("ADMIN", "SYSTEM_ADMIN"),
  getMentorAssignedStudents
);

// GET /api/admin/mentors/:mentorId/meetings
router.get(
  "/mentors/:mentorId/meetings", authenticate, authorize("ADMIN", "SYSTEM_ADMIN"),
  getMentorMeetings
);

export default router;