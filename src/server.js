import dotenv from "dotenv";
dotenv.config();

import http from "node:http";
import { Server } from "socket.io";

import cookieParser from "cookie-parser";

import app from "./app.js";
import corsOptions from "./config/cors.js";
import { resolveSession } from "./middleware/auth.middleware.js";
import { sessionKey } from "./utils/endedSessions.js";
import { assertJwtConfig } from "./utils/jwt.js";
import { startRetryTimer } from "./modules/googleCalendar/googleCalendar.service.js";
import { getConversationForUser } from "./modules/chat/messages.service.js";

/* ==========================================================
   CONFIGURATION
========================================================== */

const PORT = process.env.PORT || 5000;

assertJwtConfig();


/* ==========================================================
   HTTP SERVER
========================================================== */

const server = http.createServer(app);

/* ==========================================================
   SOCKET.IO CONFIGURATION
========================================================== */

const io = new Server(server, {
  cors: corsOptions,

  // Allow reconnection after temporary network interruptions.
  connectionStateRecovery: {
    maxDisconnectionDuration: 2 * 60 * 1000,
    skipMiddlewares: false,
  },
});

/* ==========================================================
   MAKE SOCKET.IO AVAILABLE TO EXPRESS
========================================================== */

app.set("io", io);

/* ==========================================================
   SOCKET CONNECTION HANDLING
========================================================== */

// Authenticate every socket with the same JWT + active-account rules as HTTP.
const parseCookies = cookieParser();

io.use(async (socket, next) => {
  try {
    parseCookies(socket.request, null, () => {});

    const { user } = await resolveSession(socket.request.cookies.accessToken);

    if (user.mustChangePassword) {
      return next(new Error("Authentication required"));
    }

    socket.data.user = user;
    socket.data.session = sessionKey(socket.request.cookies.accessToken);

    return next();
  } catch {
    return next(new Error("Authentication required"));
  }
});

const conversationRoom = (conversationId) => `conversation:${conversationId}`;

io.on("connection", (socket) => {
  socket.join([`user:${socket.data.user.id}`, `session:${socket.data.session}`]);
  console.log(`💬 Socket connected: ${socket.id}`);

  // Join a conversation room only after verifying participation.
  socket.on("chat:join", async (payload, ack) => {
    const reply = typeof ack === "function" ? ack : () => {};
    const conversationId = String(payload?.conversationId || "");

    if (!conversationId) {
      return reply({ ok: false, message: "conversationId is required" });
    }

    try {
      await getConversationForUser(conversationId, socket.data.user.id);
      await socket.join(conversationRoom(conversationId));
      return reply({ ok: true });
    } catch (error) {
      return reply({
        ok: false,
        message: error?.message || "Unable to join conversation",
      });
    }
  });

  socket.on("chat:leave", (payload) => {
    const conversationId = String(payload?.conversationId || "");

    if (conversationId) {
      socket.leave(conversationRoom(conversationId));
    }
  });

  socket.on("disconnect", (reason) => {
    console.log(
      `🔌 Socket disconnected: ${socket.id} (${reason})`
    );
  });
});

/* ==========================================================
   PROCESS ERROR HANDLERS
========================================================== */

process.on("uncaughtException", (error) => {
  console.error("❌ Uncaught Exception:", error);

  // An uncaught exception may leave the process in an
  // inconsistent state. Exit so the process manager can restart it.
  process.exit(1);
});

process.on("unhandledRejection", (error) => {
  console.error("❌ Unhandled Rejection:", error);

  // Terminate gracefully rather than continue in an unknown state.
  server.close(() => {
    io.close(() => {
      process.exit(1);
    });
  });

  // Avoid hanging indefinitely if connections do not close.
  setTimeout(() => {
    process.exit(1);
  }, 10000).unref();
});

/* ==========================================================
   GRACEFUL SHUTDOWN
========================================================== */

let isShuttingDown = false;

const shutdown = (signal) => {
  if (isShuttingDown) return;

  isShuttingDown = true;

  console.log(`\n${signal} received. Shutting down...`);

  server.close(() => {
    console.log("✅ HTTP server closed");

    io.close(() => {
      console.log("✅ Socket.IO closed");
      process.exit(0);
    });
  });

  setTimeout(() => {
    console.error("⚠️ Forced shutdown after timeout");
    process.exit(1);
  }, 10000).unref();
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

/* ==========================================================
   START SERVER
========================================================== */

startRetryTimer();

server.listen(PORT, () => {
  console.log("=======================================");
  console.log("🚀 Mentor-Mentee Backend Started");
  console.log(`🌐 Server      : http://localhost:${PORT}`);
  console.log(
    `📦 Environment : ${process.env.NODE_ENV || "development"}`
  );
  console.log("💬 Socket.IO   : Enabled");
  console.log("=======================================");
});

/* ==========================================================
   EXPORTS
========================================================== */

// Useful if another server module needs these instances.
export { server, io };