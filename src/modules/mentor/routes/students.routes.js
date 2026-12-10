import { authenticate } from "../../../middleware/auth.middleware.js";
import { authorize } from "../../../middleware/role.middleware.js";
import express from "express";

import StudentsController from "../controllers/students.controller.js";

const router = express.Router();

// Each mentor router enforces its own auth (independent of mount order).
router.use(authenticate, authorize("MENTOR"));

/* ==========================================================
   MENTOR STUDENTS
========================================================== */

router.get("/", StudentsController.getMyStudents);

export default router;
