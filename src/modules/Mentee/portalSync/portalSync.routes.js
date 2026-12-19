import express from "express";

import asyncHandler from "../../../utils/asyncHandler.js";
import {
  cancelSync,
  commitSync,
  getSyncStatus,
  ingestSnapshot,
  openSyncBrowser,
  startSync,
} from "./portalSync.service.js";

/* ==========================================================
   PORTAL SYNC ROUTES  (mounted at /api/mentee/portal-sync)
   :type is "attendance" (ESPro) or "academics" (Knowledge Pro).
   Each type only ever writes its own data.
========================================================== */

const router = express.Router();

const noStore = (_req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  next();
};

router.use(noStore);

// Tables read from the student's own portal tab by the bookmark, relayed by
// the app's receiver page. Goes into whichever sync the student started.
router.post(
  "/ingest",
  asyncHandler(async (req, res) => {
    const data = await ingestSnapshot(req.user.id, req.body);
    res.status(200).json({ success: true, data });
  }),
);

router.post(
  "/:type/start",
  asyncHandler(async (req, res) => {
    const data = await startSync(req.user.id, req.params.type);
    res.status(200).json({ success: true, data });
  }),
);

// Opens the sync browser window on this computer at the portal login page.
router.post(
  "/:type/open-browser",
  asyncHandler(async (req, res) => {
    const data = await openSyncBrowser(req.user.id, req.params.type);
    res.status(200).json({ success: true, data });
  }),
);

router.get(
  "/:type/status",
  asyncHandler(async (req, res) => {
    const data = await getSyncStatus(req.user.id, req.params.type);
    res.status(200).json({ success: true, data });
  }),
);

router.post(
  "/:type/commit",
  asyncHandler(async (req, res) => {
    const data = await commitSync(req.user.id, req.params.type, req.body);
    res.status(200).json({ success: true, message: "Synced successfully.", data });
  }),
);

router.post(
  "/:type/cancel",
  asyncHandler(async (req, res) => {
    const data = await cancelSync(req.user.id, req.params.type);
    res.status(200).json({ success: true, data });
  }),
);

export default router;
