import { authenticate } from "../../../middleware/auth.middleware.js";
import { authorize } from "../../../middleware/role.middleware.js";
import express from "express";
import MentoringAttendanceController from "../controllers/mentoringAttendance.controller.js";

const router = express.Router();

// Each mentor router enforces its own auth (independent of mount order).
router.use(authenticate, authorize("MENTOR"));

router.get("/students/:studentId/summary", MentoringAttendanceController.getStudentSummary);
router.get("/", MentoringAttendanceController.getForDate);
router.put("/", MentoringAttendanceController.saveForDate);

export default router;
