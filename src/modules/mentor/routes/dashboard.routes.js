
import { authenticate } from "../../../middleware/auth.middleware.js";
import { authorize } from "../../../middleware/role.middleware.js";
import express from "express";
import DashboardController from "../controllers/dashboard.controller.js";

const router = express.Router();

// Each mentor router enforces its own auth (independent of mount order).
router.use(authenticate, authorize("MENTOR"));

// ==========================================================
// DASHBOARD BANNER
// GET /api/mentor/dashboard/banner
// ==========================================================

router.get("/banner", DashboardController.getBanner);

// ==========================================================
// DASHBOARD OVERVIEW
// GET /api/mentor/dashboard/overview
// ==========================================================

router.get("/overview", DashboardController.getOverview);

export default router;
