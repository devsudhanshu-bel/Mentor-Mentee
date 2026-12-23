import express from "express";

import ApiResponse from "../../../utils/ApiResponse.js";
import asyncHandler from "../../../utils/asyncHandler.js";
import InsightsService from "./insights.service.js";

// Mounted under /api/admin, after authentication and the admin role check.
const router = express.Router();

const send = (res, message, data) => res.status(200).json(new ApiResponse(200, message, data));

router.get("/search", asyncHandler(async (req, res) =>
  send(res, "Search results fetched successfully.", await InsightsService.search(req.query.q))));

router.get("/mentor-follow-up", asyncHandler(async (req, res) =>
  send(res, "Mentor follow-up list fetched successfully.",
    await InsightsService.getMentorFollowUp(req.query.week))));

router.post("/mentor-follow-up/remind", asyncHandler(async (req, res) =>
  send(res, "Reminders sent successfully.",
    await InsightsService.sendMentorReminders(req.user.id, req.body))));

router.get("/attention", asyncHandler(async (_req, res) =>
  send(res, "Students needing attention fetched successfully.",
    await InsightsService.getStudentsNeedingAttention())));

router.get("/monthly-report", asyncHandler(async (req, res) =>
  send(res, "Monthly report fetched successfully.",
    await InsightsService.getMonthlyReport(req.query.month))));

export default router;
