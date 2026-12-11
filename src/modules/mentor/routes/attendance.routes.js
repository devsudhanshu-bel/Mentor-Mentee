
import { authenticate } from "../../../middleware/auth.middleware.js";
import { authorize } from "../../../middleware/role.middleware.js";
import express from "express";
import mentorAttendanceController from "../controllers/attendance.controller.js";

// Import the same authentication middleware used by your
// existing mentor academics routes if this router needs it.

const router = express.Router();

// Each mentor router enforces its own auth (independent of mount order).
router.use(authenticate, authorize("MENTOR"));

router.get(
  "/:studentId/attendance",
  mentorAttendanceController.getAttendance,
);

export default router;
