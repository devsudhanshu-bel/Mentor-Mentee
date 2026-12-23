import { Router } from "express";

import { authenticate } from "../../middleware/auth.middleware.js";
import { authorize } from "../../middleware/role.middleware.js";
import asyncHandler from "../../utils/asyncHandler.js";
import * as service from "./googleCalendar.service.js";

const router = Router();

router.use(authenticate, authorize("STUDENT", "MENTOR"));

const send = (action) =>
  asyncHandler(async (req, res) => {
    res.set("Cache-Control", "private, no-store");
    res.status(200).json({ success: true, data: await action(req) });
  });

router.get("/status", send((req) => service.getStatus(req.user)));
router.post("/connect", send((req) => service.startConnect(req.user, req.headers.origin)));
router.post("/callback", send((req) => service.finishConnect(req.user, req.body)));
router.post("/sync", send((req) => service.syncNow(req.user)));
router.delete("/", send((req) => service.disconnect(req.user)));

export default router;
