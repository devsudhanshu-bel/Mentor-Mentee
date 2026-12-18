import express from "express";

import validate from "../../../../../middleware/validate.middleware.js";
import ParentController from "../controllers/parent.controller.js";
import parentSchema from "../validators/parent.validator.js";

const router = express.Router();

/* ==========================================================
   Parent Details
========================================================== */

// Create Parent Details
router.post(
  "/",
  validate(parentSchema),
  ParentController.create
);

// Get Parent Details
router.get(
  "/",
  ParentController.get
);

// Update Parent Details
router.put(
  "/",
  validate(parentSchema),
  ParentController.update
);

export default router;