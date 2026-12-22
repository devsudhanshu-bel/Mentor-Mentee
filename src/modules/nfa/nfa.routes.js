import express from "express";

import { authenticate } from "../../middleware/auth.middleware.js";
import { authorize } from "../../middleware/role.middleware.js";
import upload, { limitUploads } from "../../middleware/upload.middleware.js";
import { NFA_ONLY_ROLES } from "../../shared/constants.js";
import * as nfa from "./nfa.service.js";
import { parseContent, parseDecision, parseScan, parseSignature, parseWithdraw } from "./nfa.validation.js";

const router = express.Router();

router.use(authenticate, authorize("MENTOR", "ADMIN", ...NFA_ONLY_ROLES));
router.use((req, res, next) => {
  res.setHeader("Cache-Control", "private, no-store");
  next();
});

const teacherOnly = authorize("MENTOR");

// Express 5 forwards rejected promises to the error handler.
const send = (handler) => async (req, res) =>
  res.json({ success: true, data: (await handler(req)) ?? null });

router.get("/me", send((req) => nfa.getMe(req.user)));
router.get("/badge", send(async (req) => ({ count: await nfa.getBadge(req.user) })));

router.put(
  "/signature",
  limitUploads,
  upload.single("signature"),
  send((req) => nfa.saveSignature(req.user, parseSignature(req.body), req.file))
);
router.get("/signature", async (req, res) =>
  res.sendFile(await nfa.getSignatureFile(req.user), { dotfiles: "allow", cacheControl: false })
);

router.post(
  "/scans",
  authorize("MENTOR", "ADMIN"),
  limitUploads,
  upload.single("scan"),
  send((req) => nfa.archiveScan(req.user, parseScan(req.body), req.file))
);

router.get("/", send((req) => nfa.listNfas(req.user)));
router.post("/", teacherOnly, send((req) => nfa.createDraft(req.user, parseContent(req.body))));

router.get("/:id", send((req) => nfa.getNfa(req.user, req.params.id)));
router.put(
  "/:id",
  teacherOnly,
  send((req) => nfa.updateDraft(req.user, req.params.id, parseContent(req.body)))
);
router.delete("/:id", teacherOnly, send((req) => nfa.deleteDraft(req.user, req.params.id)));

router.post("/:id/submit", teacherOnly, send((req) => nfa.submitNfa(req.user, req.params.id)));
router.post(
  "/:id/decision",
  authorize("ADMIN", ...NFA_ONLY_ROLES),
  send((req) => nfa.decideNfa(req.user, req.params.id, parseDecision(req.body)))
);
router.post(
  "/:id/withdraw",
  send((req) => nfa.withdrawNfa(req.user, req.params.id, parseWithdraw(req.body)))
);

router.get("/:id/pdf", async (req, res) => {
  const pdf = await nfa.renderPdf(req.user, req.params.id);
  res.type("application/pdf").send(pdf);
});
router.get("/:id/scan", async (req, res) => {
  const { path, mime } = await nfa.getScanFile(req.user, req.params.id);
  res.type(mime).sendFile(path, { dotfiles: "allow", cacheControl: false });
});

export default router;
