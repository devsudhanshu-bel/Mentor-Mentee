import { randomUUID } from "node:crypto";
import { Prisma } from "../../generated/prisma-hod/index.js";
import prisma from "../../config/prisma.hod.js";

const DEFAULT_PAGE_SIZE = 30;
const MAX_PAGE_SIZE = 100;

// teachers has no profileImage column (the photo lives in teacher_profiles),
// so asking for it fails every chat lookup.
const TEACHER_CHAT_SELECT = {
  id: true,
  userAccountId: true,
  fullName: true,
};

const STUDENT_CHAT_SELECT = {
  id: true,
  userAccountId: true,
  fullName: true,
  registerNumber: true,
  profileImage: true,
};

const createError = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const getUserId = (userId) => {
  if (!userId || typeof userId !== "string") {
    throw createError("Authenticated user ID is required.", 401);
  }

  return userId;
};

const getPagination = (page, limit) => {
  const parsedPage = Math.max(1, Number.parseInt(page, 10) || 1);
  const parsedLimit = Math.min(
    MAX_PAGE_SIZE,
    Math.max(1, Number.parseInt(limit, 10) || DEFAULT_PAGE_SIZE)
  );

  return {
    page: parsedPage,
    limit: parsedLimit,
    skip: (parsedPage - 1) * parsedLimit,
  };
};

/**
 * Check whether any assignment exists between the mentor
 * and mentee, regardless of its status.
 *
 * Conversations store user-account IDs.
 * Mentor assignments store teacher/student profile IDs.
 */
const hasAnyAssignment = async (
  conversation,
  tx = prisma,
  { activeOnly = false } = {}
) => {
  const [mentor, mentee] = await Promise.all([
    tx.teachers.findUnique({
      where: {
        userAccountId: conversation.mentorUserAccountId,
      },
      select: { id: true },
    }),

    tx.students.findUnique({
      where: {
        userAccountId: conversation.menteeUserAccountId,
      },
      select: { id: true },
    }),
  ]);

  if (!mentor || !mentee) {
    return false;
  }

  const assignment = await tx.mentor_assignments.findFirst({
    where: {
      teacherId: mentor.id,
      studentId: mentee.id,
      ...(activeOnly ? { status: "ACTIVE" } : {}),
    },
    select: { id: true },
  });

  return Boolean(assignment);
};

/**
 * Validate conversation existence, participant access,
 * and assignment existence. Reading allows any past assignment
 * (read-only history); pass { requireActive: true } for writes so
 * a mentor cannot message a student who was transferred away.
 */
export const getConversationForUser = async (
  conversationId,
  userId,
  tx = prisma,
  { requireActive = false } = {}
) => {
  const conversation = await tx.conversations.findUnique({
    where: { id: conversationId },
  });

  if (!conversation) {
    throw createError("Conversation not found.", 404);
  }

  const isParticipant =
    conversation.mentorUserAccountId === userId ||
    conversation.menteeUserAccountId === userId;

  if (!isParticipant) {
    throw createError(
      "You do not have access to this conversation.",
      403
    );
  }

  const assignmentExists = await hasAnyAssignment(
    conversation,
    tx
  );

  if (!assignmentExists) {
    throw createError(
      "No assignment exists between this mentor and mentee.",
      403
    );
  }

  if (requireActive) {
    const activeExists = await hasAnyAssignment(conversation, tx, {
      activeOnly: true,
    });

    if (!activeExists) {
      throw createError(
        "This mentoring assignment is no longer active. The conversation is read-only.",
        403
      );
    }
  }

  return conversation;
};

/**
 * Fetch conversations for ALL mentor assignments, regardless of
 * assignment status. Missing conversations are created only when
 * createMissing is true (POST /api/chat/conversations/sync), so the
 * GET route never writes to the database.
 *
 * Returns minimal participant identity, latest message, and unread count.
 */
export const getMyConversations = async (
  authenticatedUserId,
  { createMissing = false } = {}
) => {
  const userId = getUserId(authenticatedUserId);

  const [teacher, student] = await Promise.all([
    prisma.teachers.findUnique({
      where: { userAccountId: userId },
      select: TEACHER_CHAT_SELECT,
    }),

    prisma.students.findUnique({
      where: { userAccountId: userId },
      select: STUDENT_CHAT_SELECT,
    }),
  ]);

  if (!teacher && !student) {
    return [];
  }

  if (teacher && student) {
    throw createError(
      "This account is linked to both a teacher and student profile.",
      403
    );
  }

  let assignments = [];

  // Mentor: fetch every assigned student, without a status filter.
  if (teacher) {
    assignments = await prisma.mentor_assignments.findMany({
      where: {
        teacherId: teacher.id,
      },
      select: {
        status: true,
        students: {
          select: STUDENT_CHAT_SELECT,
        },
      },
    });
  } else {
    // Mentee: fetch their mentor regardless of assignment status.
    assignments = await prisma.mentor_assignments.findMany({
      where: {
        studentId: student.id,
      },
      select: {
        status: true,
        teachers: {
          select: TEACHER_CHAT_SELECT,
        },
      },
    });
  }

  const uniqueAssignments = new Map();

  for (const assignment of assignments) {
    const assignedTeacher = teacher
      ? null
      : assignment.teachers;

    const assignedStudent = student
      ? null
      : assignment.students;

    const teacherProfile = teacher || assignedTeacher;
    const studentProfile = student || assignedStudent;

    const mentorUserAccountId =
      teacherProfile?.userAccountId;

    const menteeUserAccountId =
      studentProfile?.userAccountId;

    if (!mentorUserAccountId || !menteeUserAccountId) {
      continue;
    }

    const pairKey = `${mentorUserAccountId}:${menteeUserAccountId}`;
    const existingPair = uniqueAssignments.get(pairKey);
    uniqueAssignments.set(pairKey, {
      ...existingPair,
      teacherProfile,
      studentProfile,
      mentorUserAccountId,
      menteeUserAccountId,
      // When a pair has multiple term assignments, any active one keeps the
      // conversation writable; otherwise it remains available as history.
      readOnly:
        (existingPair?.readOnly ?? true) &&
        assignment.status !== "ACTIVE",
    });
  }

  const pairs = [...uniqueAssignments.values()];
  if (pairs.length === 0) return [];

  // Create all missing conversations in one statement. The unique constraint
  // makes this safe when another request creates the same pair concurrently.
  if (createMissing) {
    await prisma.conversations.createMany({
      data: pairs.map(({ mentorUserAccountId, menteeUserAccountId }) => ({
        id: randomUUID(),
        mentorUserAccountId,
        menteeUserAccountId,
      })),
      skipDuplicates: true,
    });
  }

  const peerUserAccountIds = pairs.map((pair) =>
    teacher ? pair.menteeUserAccountId : pair.mentorUserAccountId
  );
  const conversationWhere = teacher
    ? {
        mentorUserAccountId: userId,
        menteeUserAccountId: { in: peerUserAccountIds },
      }
    : {
        menteeUserAccountId: userId,
        mentorUserAccountId: { in: peerUserAccountIds },
      };

  const conversations = await prisma.conversations.findMany({
    where: conversationWhere,
    include: {
      messages: {
        where: { deletedAt: null },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 1,
      },
    },
  });

  const conversationIds = conversations.map((conversation) => conversation.id);
  const unreadRows = conversationIds.length
    ? await prisma.$queryRaw`
        SELECT m."conversationId", COUNT(*)::int AS "unreadCount"
        FROM "messages" AS m
        INNER JOIN "conversations" AS c ON c."id" = m."conversationId"
        WHERE c."id" IN (${Prisma.join(conversationIds)})
          AND m."deletedAt" IS NULL
          AND m."senderId" = CASE
            WHEN c."mentorUserAccountId" = ${userId}
              THEN c."menteeUserAccountId"
            ELSE c."mentorUserAccountId"
          END
          AND m."createdAt" > COALESCE(
            CASE
              WHEN c."mentorUserAccountId" = ${userId}
                THEN c."mentorLastReadAt"
              ELSE c."menteeLastReadAt"
            END,
            TIMESTAMP 'epoch'
          )
        GROUP BY m."conversationId"
      `
    : [];
  const unreadCounts = new Map(
    unreadRows.map((row) => [row.conversationId, Number(row.unreadCount)])
  );
  const profilesByPair = new Map(
    pairs.map((pair) => [
      `${pair.mentorUserAccountId}:${pair.menteeUserAccountId}`,
      pair,
    ])
  );

  const results = conversations.map((conversation) => {
    const pair = profilesByPair.get(
      `${conversation.mentorUserAccountId}:${conversation.menteeUserAccountId}`
    );
    const teacherProfile = pair?.teacherProfile;
    const studentProfile = pair?.studentProfile;

    return {
      id: conversation.id,
      mentorUserAccountId: conversation.mentorUserAccountId,
      menteeUserAccountId: conversation.menteeUserAccountId,
      mentorLastReadAt: conversation.mentorLastReadAt,
      menteeLastReadAt: conversation.menteeLastReadAt,
      createdAt: conversation.createdAt,
      updatedAt: conversation.updatedAt,
      mentee: {
        id: studentProfile?.id || null,
        userAccountId: studentProfile?.userAccountId || null,
        name: studentProfile?.fullName || "Mentee",
        fullName: studentProfile?.fullName || "Mentee",
        registerNumber: studentProfile?.registerNumber || null,
        profileImage: studentProfile?.profileImage || null,
      },
      mentor: {
        id: teacherProfile?.id || null,
        userAccountId: teacherProfile?.userAccountId || null,
        name: teacherProfile?.fullName || "Mentor",
        fullName: teacherProfile?.fullName || "Mentor",
        profileImage: teacherProfile?.profileImage || null,
      },
      lastMessage: conversation.messages[0] || null,
      unreadCount: unreadCounts.get(conversation.id) || 0,
      readOnly: pair?.readOnly ?? true,
    };
  });

  return results.sort(
    (a, b) =>
      new Date(b.updatedAt).getTime() -
      new Date(a.updatedAt).getTime()
  );
};

/**
 * Get paginated messages in a conversation.
 */
export const getConversationMessages = async (
  authenticatedUserId,
  conversationId,
  page = 1,
  limit = DEFAULT_PAGE_SIZE
) => {
  const userId = getUserId(authenticatedUserId);

  if (!conversationId) {
    throw createError("Conversation ID is required.");
  }

  await getConversationForUser(conversationId, userId);

  const pagination = getPagination(page, limit);

  const [messages, total] = await prisma.$transaction([
    prisma.messages.findMany({
      where: {
        conversationId,
        deletedAt: null,
      },
      orderBy: [
        { createdAt: "desc" },
        { id: "desc" },
      ],
      skip: pagination.skip,
      take: pagination.limit,
    }),

    prisma.messages.count({
      where: {
        conversationId,
        deletedAt: null,
      },
    }),
  ]);

  return {
    items: messages.reverse(),

    pagination: {
      page: pagination.page,
      limit: pagination.limit,
      total,
      totalPages: Math.ceil(total / pagination.limit),
    },
  };
};

/**
 * Send a message and emit it after the transaction commits.
 */
export const sendMessage = async (
  authenticatedUserId,
  conversationId,
  content,
  io = null
) => {
  const userId = getUserId(authenticatedUserId);

  if (!conversationId) {
    throw createError("Conversation ID is required.");
  }

  if (typeof content !== "string" || !content.trim()) {
    throw createError("Message content cannot be empty.");
  }

  const trimmedContent = content.trim();

  if (trimmedContent.length > 10000) {
    throw createError("Message cannot exceed 10,000 characters.");
  }

  const { message, conversation } = await prisma.$transaction(
    async (tx) => {
      const conversation = await getConversationForUser(
        conversationId,
        userId,
        tx,
        { requireActive: true }
      );

      const message = await tx.messages.create({
        data: {
          id: randomUUID(),
          conversationId,
          senderId: userId,
          content: trimmedContent,
        },
      });

      await tx.conversations.update({
        where: { id: conversationId },
        data: { updatedAt: message.createdAt },
      });

      return {
        message,
        conversation,
      };
    }
  );

  // Broadcast only after the database transaction succeeds.
  // The socket room must be joined by authorized participants.
  if (io) {
    io.to(`conversation:${conversation.id}`).emit(
      "chat:message",
      message
    );
  }

  return message;
};

/**
 * Mark the authenticated participant's conversation as read.
 */
export const markConversationRead = async (
  authenticatedUserId,
  conversationId
) => {
  const userId = getUserId(authenticatedUserId);

  if (!conversationId) {
    throw createError("Conversation ID is required.");
  }

  return prisma.$transaction(async (tx) => {
    const conversation = await getConversationForUser(
      conversationId,
      userId,
      tx
    );

    const isMentor =
      conversation.mentorUserAccountId === userId;

    return tx.conversations.update({
      where: { id: conversationId },

      data: isMentor
        ? { mentorLastReadAt: new Date() }
        : { menteeLastReadAt: new Date() },
    });
  });
};
