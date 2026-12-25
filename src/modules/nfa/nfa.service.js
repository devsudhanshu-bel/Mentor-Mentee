import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";

import hodPrisma from "../../config/prisma.hod.js";
import ApiError from "../../utils/ApiError.js";
import { deleteLocalFile, getLocalFilePath, uploadLocalFile } from "../../utils/localStorage.js";
import { assertUsableSignature, buildNfaPdf } from "./nfa.pdf.js";

// Approval order. The teacher submits; each stage passes it to the next.
export const APPROVAL_STAGES = ["HOD", "DEAN", "ASSISTANT_DIRECTOR", "DIRECTOR"];

const STAGE_LABEL = {
  HOD: "HOD",
  DEAN: "Dean",
  ASSISTANT_DIRECTOR: "Assistant Director",
  DIRECTOR: "Director",
};

// The account role that signs at each stage. SYSTEM_ADMIN can view, not sign.
const ROLE_OF_STAGE = {
  HOD: "ADMIN",
  DEAN: "DEAN",
  ASSISTANT_DIRECTOR: "ASSISTANT_DIRECTOR",
  DIRECTOR: "DIRECTOR",
};

// Printed on every NFA exactly as on the college's paper form. Update here when
// an office holder changes; NFAs already signed keep the name they were signed with.
export const FIXED_SIGNERS = {
  HOD: { fullName: "Dr. Micheal Moses T", designation: "Coordinator, Dept. of ADSE" },
  DEAN: { fullName: "Dr. Mary Anita E A", designation: "Associate Dean - SoET" },
  ASSISTANT_DIRECTOR: {
    fullName: "Fr. Shijin P. J.",
    designation: "Assistant Director, SoET and\nFinance Officer, Kengeri Campus.",
  },
  DIRECTOR: { fullName: "Dr. Jiby Jose", designation: "Director, SoET,\nKengeri Campus" },
};

const stageOfRole = (role) =>
  APPROVAL_STAGES.find((stage) => ROLE_OF_STAGE[stage] === role) || null;

const isDepartmentAdmin = (role) => role === "ADMIN" || role === "SYSTEM_ADMIN";

const NOT_FOUND = () => new ApiError(404, "NFA not found");
const CHANGED = () =>
  new ApiError(409, "This NFA has changed since you opened it. Please reload and try again.");

// ==========================================================
// WHO CAN SEE WHAT
// ==========================================================

const visibleTo = (user) => {
  if (user.role === "MENTOR") return { creatorId: user.id };
  if (isDepartmentAdmin(user.role)) return { status: { not: "DRAFT" } };

  // Other approvers see an NFA only once it has reached them.
  const stage = stageOfRole(user.role);
  return {
    OR: [
      { status: "PENDING", stage },
      { nfa_actions: { some: { stage } } },
    ],
  };
};

const findVisible = async (user, id) => {
  const nfa = await hodPrisma.nfa_requests.findFirst({
    where: { AND: [{ id }, visibleTo(user)] },
    include: { nfa_actions: { orderBy: { createdAt: "asc" } } },
  });
  if (!nfa) throw NOT_FOUND();
  return nfa;
};

const canDecide = (user, nfa) =>
  nfa.status === "PENDING" && nfa.stage === stageOfRole(user.role);

// The teacher can change an NFA only while nobody is reviewing it.
const EDITABLE = ["DRAFT", "REJECTED", "WITHDRAWN"];

const canEdit = (user, nfa) => nfa.creatorId === user.id && EDITABLE.includes(nfa.status);

// The teacher can take back a sent NFA; an approver can take back their own
// approval, even after it has moved on or been fully approved.
const canWithdraw = (user, nfa) => {
  if (!["PENDING", "APPROVED"].includes(nfa.status)) return false;
  if (nfa.creatorId === user.id) return true;
  const stage = stageOfRole(user.role);
  return nfa.nfa_actions.some(
    (a) => a.version === nfa.version && a.stage === stage && a.action === "APPROVED"
  );
};

const markRead = (db, nfaId, userAccountId, readAt = new Date()) =>
  db.nfa_reads.upsert({
    where: { nfaId_userAccountId: { nfaId, userAccountId } },
    create: { nfaId, userAccountId, readAt },
    update: { readAt },
  });

// ==========================================================
// SIGNATURE PROFILE
// ==========================================================

const accountDetails = {
  role: true,
  nfa_signatures: true,
  teachers: { select: { fullName: true, designation: true } },
  admin_profiles: { select: { fullName: true, designation: true } },
};

const toProfile = (account) => {
  const storageKey = account.nfa_signatures?.storageKey || null;
  const fixed = FIXED_SIGNERS[stageOfRole(account.role)];
  if (fixed) return { ...fixed, nameLocked: true, designationLocked: true, storageKey };
  return teacherProfile(account, storageKey);
};

const teacherProfile = (account, storageKey) => ({
  // A teacher's name always comes from the staff record.
  fullName:
    account.teachers?.fullName ||
    account.nfa_signatures?.fullName ||
    account.admin_profiles?.fullName ||
    "",
  nameLocked: Boolean(account.teachers?.fullName),
  designation:
    account.nfa_signatures?.designation ||
    account.teachers?.designation ||
    account.admin_profiles?.designation ||
    "",
  designationLocked: false,
  storageKey,
});

const getProfile = async (userId) =>
  toProfile(
    await hodPrisma.user_accounts.findUniqueOrThrow({
      where: { id: userId },
      select: accountDetails,
    })
  );

const requireSignature = async (userId) => {
  const profile = await getProfile(userId);
  if (!profile.storageKey || !profile.fullName || !profile.designation) {
    throw new ApiError(400, "Add your signature, name and designation before signing.");
  }
  return profile;
};

export const getMe = async (user) => {
  const { storageKey, ...profile } = await getProfile(user.id);
  return {
    ...profile,
    id: user.id,
    email: user.email,
    hasSignature: Boolean(storageKey),
    stage: stageOfRole(user.role),
    canCreate: user.role === "MENTOR",
  };
};

export const saveSignature = async (user, input, file) => {
  const current = await getProfile(user.id);
  const name = current.nameLocked ? current.fullName : input.fullName;
  const designation = current.designationLocked ? current.designation : input.designation;
  if (!name) throw new ApiError(400, "Name is required.");
  if (!file && !current.storageKey) throw new ApiError(400, "Choose a signature image.");

  let storageKey = current.storageKey;
  if (file) {
    if (!/^image\/(png|jpe?g)$/.test(file.mimetype)) {
      throw new ApiError(400, "The signature must be a PNG or JPG image.");
    }
    try {
      await assertUsableSignature(file.buffer);
    } catch {
      throw new ApiError(400, "This image could not be read. Try another PNG or JPG.");
    }
    // The previous image is kept: NFAs already signed still use it.
    ({ storageKey } = await uploadLocalFile(file, "nfa", ["signatures"]));
  }

  const data = { fullName: name, designation, storageKey, updatedAt: new Date() };
  await hodPrisma.nfa_signatures.upsert({
    where: { userAccountId: user.id },
    create: { userAccountId: user.id, ...data },
    update: data,
  });
  return getMe(user);
};

export const getSignatureFile = async (user) => {
  const { storageKey } = await getProfile(user.id);
  if (!storageKey) throw new ApiError(404, "No signature saved");
  return getLocalFilePath(storageKey);
};

// ==========================================================
// LIST AND DETAIL
// ==========================================================

const isUnread = (nfa) =>
  ["REJECTED", "WITHDRAWN", "APPROVED"].includes(nfa.status) &&
  !(nfa.nfa_reads[0]?.readAt >= nfa.updatedAt);

const LIST_FIELDS = (userId) => ({
  id: true,
  title: true,
  refNo: true,
  nfaDate: true,
  status: true,
  stage: true,
  version: true,
  updatedAt: true,
  creatorId: true,
  user_accounts: {
    select: { username: true, teachers: { select: { fullName: true } } },
  },
  nfa_reads: { where: { userAccountId: userId }, select: { readAt: true } },
});

export const listNfas = async (user) => {
  const rows = await hodPrisma.nfa_requests.findMany({
    where: visibleTo(user),
    orderBy: { updatedAt: "desc" },
    select: LIST_FIELDS(user.id),
  });

  return rows.map((nfa) => ({
    id: nfa.id,
    title: nfa.title,
    refNo: nfa.refNo,
    nfaDate: nfa.nfaDate.toISOString().slice(0, 10),
    status: nfa.status,
    stage: nfa.stage,
    version: nfa.version,
    updatedAt: nfa.updatedAt,
    createdBy: nfa.user_accounts.teachers?.fullName || nfa.user_accounts.username,
    needsMyAction: canDecide(user, nfa),
    unread: isUnread(nfa),
  }));
};

// Waiting for me, plus results I have not opened yet.
export const getBadge = async (user) => {
  const rows = await hodPrisma.nfa_requests.findMany({
    where: {
      AND: [visibleTo(user), { status: { in: ["PENDING", "REJECTED", "WITHDRAWN", "APPROVED"] } }],
    },
    select: {
      status: true,
      stage: true,
      updatedAt: true,
      nfa_reads: { where: { userAccountId: user.id }, select: { readAt: true } },
    },
  });
  return rows.filter((nfa) => canDecide(user, nfa) || isUnread(nfa)).length;
};

export const getNfa = async (user, id) => {
  const nfa = await findVisible(user, id);
  await markRead(hodPrisma, id, user.id);

  return {
    id: nfa.id,
    title: nfa.title,
    refNo: nfa.refNo || "",
    nfaDate: nfa.nfaDate.toISOString().slice(0, 10),
    body: nfa.body,
    annexure: nfa.annexure,
    status: nfa.status,
    stage: nfa.stage,
    version: nfa.version,
    updatedAt: nfa.updatedAt,
    scanName: nfa.scanName,
    scanMime: nfa.scanMime,
    isMine: nfa.creatorId === user.id,
    canEdit: canEdit(user, nfa),
    canDecide: canDecide(user, nfa),
    canWithdraw: canWithdraw(user, nfa),
    actions: nfa.nfa_actions.map((a) => ({
      id: a.id,
      version: a.version,
      stage: a.stage,
      action: a.action,
      by: a.actorName,
      designation: a.actorDesignation,
      comment: a.comment,
      at: a.createdAt,
    })),
  };
};

// ==========================================================
// DRAFTS
// ==========================================================

const toData = ({ nfaDate, refNo, ...content }) => ({
  ...content,
  refNo: refNo || null,
  nfaDate: new Date(`${nfaDate}T00:00:00.000Z`),
});

export const createDraft = async (user, content) => {
  const { id } = await hodPrisma.nfa_requests.create({
    data: { id: randomUUID(), creatorId: user.id, ...toData(content), updatedAt: new Date() },
  });
  return { id };
};

export const updateDraft = async (user, id, content) => {
  const { count } = await hodPrisma.nfa_requests.updateMany({
    where: { id, creatorId: user.id, status: { in: EDITABLE } },
    data: { ...toData(content), updatedAt: new Date() },
  });
  if (!count) throw new ApiError(409, "This NFA can no longer be edited.");
  await markRead(hodPrisma, id, user.id);
  return { id };
};

export const deleteDraft = async (user, id) => {
  const { count } = await hodPrisma.nfa_requests.deleteMany({
    where: { id, creatorId: user.id, status: "DRAFT" },
  });
  if (!count) throw new ApiError(409, "Only a draft that was never sent can be deleted.");
};

// ==========================================================
// APPROVAL FLOW
// ==========================================================

const hasText = (blocks) =>
  blocks.some((b) => b.type === "table" || b.runs.some((r) => r.text.trim()));

export const submitNfa = async (user, id) => {
  const nfa = await hodPrisma.nfa_requests.findFirst({ where: { id, creatorId: user.id } });
  if (!nfa) throw NOT_FOUND();
  if (!canEdit(user, nfa)) throw new ApiError(409, "This NFA has already been sent.");
  if (!hasText(nfa.body)) throw new ApiError(400, "Write the NFA before sending it.");

  const profile = await requireSignature(user.id);

  const approvers = await hodPrisma.user_accounts.findMany({
    where: { isActive: true, role: { in: Object.values(ROLE_OF_STAGE) } },
    select: { role: true },
  });
  const missing = APPROVAL_STAGES.filter(
    (stage) => !approvers.some((a) => a.role === ROLE_OF_STAGE[stage])
  );
  if (missing.length) {
    throw new ApiError(
      409,
      `No active login exists yet for: ${missing.map((s) => STAGE_LABEL[s]).join(", ")}.`
    );
  }

  const now = new Date();
  const version = nfa.version + 1;

  await hodPrisma.$transaction(async (tx) => {
    // updatedAt guards against an edit saved in another tab meanwhile.
    const { count } = await tx.nfa_requests.updateMany({
      where: { id, version: nfa.version, status: nfa.status, updatedAt: nfa.updatedAt },
      data: { status: "PENDING", stage: APPROVAL_STAGES[0], version, updatedAt: now },
    });
    if (!count) throw CHANGED();
    await tx.nfa_actions.create({
      data: actionData({ id, version, stage: "TEACHER", action: "SUBMITTED", user, profile, now }),
    });
    await markRead(tx, id, user.id, now);
  });
};

const actionData = ({ id, version, stage, action, user, profile, now, comment }) => ({
  id: randomUUID(),
  nfaId: id,
  version,
  stage,
  action,
  actorId: user.id,
  actorName: profile.fullName,
  actorDesignation: profile.designation,
  signatureKey: ["SUBMITTED", "APPROVED"].includes(action) ? profile.storageKey : null,
  comment: comment || null,
  createdAt: now,
});

export const decideNfa = async (user, id, { version, decision, comment }) => {
  const stage = stageOfRole(user.role);
  const nfa = await findVisible(user, id);
  if (nfa.version !== version || !canDecide(user, nfa)) throw CHANGED();

  const approve = decision === "APPROVE";
  const profile = approve ? await requireSignature(user.id) : await getProfile(user.id);

  const next = APPROVAL_STAGES[APPROVAL_STAGES.indexOf(stage) + 1] || null;
  const now = new Date();

  await hodPrisma.$transaction(async (tx) => {
    const { count } = await tx.nfa_requests.updateMany({
      where: { id, version, stage, status: "PENDING" },
      data: approve
        ? { status: next ? "PENDING" : "APPROVED", stage: next, updatedAt: now }
        : { status: "REJECTED", stage: null, updatedAt: now },
    });
    if (!count) throw CHANGED();
    await tx.nfa_actions.create({
      data: actionData({
        id,
        version,
        stage,
        action: approve ? "APPROVED" : "REJECTED",
        user,
        profile,
        now,
        comment,
      }),
    });
    await markRead(tx, id, user.id, now);
  });
};

export const withdrawNfa = async (user, id, { version, comment }) => {
  const nfa = await findVisible(user, id);
  if (nfa.version !== version || !canWithdraw(user, nfa)) throw CHANGED();

  const byTeacher = nfa.creatorId === user.id;
  if (!byTeacher && !comment) {
    throw new ApiError(400, "Please give a reason for withdrawing your approval.");
  }
  const profile = await getProfile(user.id);
  const now = new Date();

  await hodPrisma.$transaction(async (tx) => {
    // updatedAt guards against someone else deciding at the same moment.
    const { count } = await tx.nfa_requests.updateMany({
      where: { id, version, status: nfa.status, updatedAt: nfa.updatedAt },
      data: { status: byTeacher ? "WITHDRAWN" : "REJECTED", stage: null, updatedAt: now },
    });
    if (!count) throw CHANGED();
    await tx.nfa_actions.create({
      data: actionData({
        id,
        version,
        stage: byTeacher ? "TEACHER" : stageOfRole(user.role),
        action: "WITHDRAWN",
        user,
        profile,
        now,
        comment,
      }),
    });
    await markRead(tx, id, user.id, now);
  });
};

// ==========================================================
// PDF
// ==========================================================

export const renderPdf = async (user, id) => {
  const nfa = await findVisible(user, id);
  if (nfa.status === "ARCHIVED") throw NOT_FOUND();

  const signed = nfa.nfa_actions.filter(
    (a) => a.version === nfa.version && ["SUBMITTED", "APPROVED"].includes(a.action)
  );
  // An edited, not yet re-sent NFA must not carry the old signatures.
  const editable = EDITABLE.includes(nfa.status);

  const teacher = await getProfile(nfa.creatorId);

  const signerFor = async (stage) => {
    const action = editable ? null : signed.find((a) => a.stage === stage);
    if (action) {
      return {
        name: action.actorName,
        designation: action.actorDesignation,
        signature: await fs.readFile(await getLocalFilePath(action.signatureKey)),
      };
    }
    const { fullName, designation } = FIXED_SIGNERS[stage] || teacher;
    return { name: fullName, designation };
  };

  return buildNfaPdf({
    ...nfa,
    signers: await Promise.all(["TEACHER", ...APPROVAL_STAGES].map(signerFor)),
  });
};

// ==========================================================
// SCANNED HARD COPIES (record only, no approval)
// ==========================================================

export const archiveScan = async (user, details, file) => {
  if (!file) throw new ApiError(400, "Choose the scanned file.");
  if (!/^(application\/pdf|image\/(png|jpe?g))$/.test(file.mimetype)) {
    throw new ApiError(400, "The scan must be a PDF, JPG or PNG.");
  }

  const stored = await uploadLocalFile(file, "nfa", ["scans"]);
  try {
    const { id } = await hodPrisma.nfa_requests.create({
      data: {
        id: randomUUID(),
        creatorId: user.id,
        ...toData(details),
        body: [],
        annexure: [],
        status: "ARCHIVED",
        scanKey: stored.storageKey,
        scanName: file.originalname.slice(0, 200),
        scanMime: file.mimetype,
        updatedAt: new Date(),
      },
    });
    return { id };
  } catch (error) {
    await deleteLocalFile(stored.storageKey);
    throw error;
  }
};

export const getScanFile = async (user, id) => {
  const nfa = await findVisible(user, id);
  if (!nfa.scanKey) throw NOT_FOUND();
  return { path: await getLocalFilePath(nfa.scanKey), mime: nfa.scanMime };
};
