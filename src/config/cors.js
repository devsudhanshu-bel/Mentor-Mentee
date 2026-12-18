import ApiError from "../utils/ApiError.js";

const isAllowed = (origin, host) => {
  const allowedOrigins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    ...(process.env.CLIENT_URL || "")
      .split(",")
      .map((value) => value.trim().replace(/\/+$/, ""))
      .filter(Boolean),
  ];

  if (!origin || allowedOrigins.includes(origin)) return true;

  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
};

// Shared by Express and Socket.IO. Login uses a cookie, so refusing unknown
// origins here is also the CSRF protection.
const corsOptions = (req, callback) => {
  const { origin, host } = req.headers;

  if (!isAllowed(origin, host)) {
    return callback(new ApiError(403, "Origin not allowed"));
  }

  return callback(null, {
    origin: true,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: [
      "Accept",
      "Content-Type",
      "Cache-Control",
      "Pragma",
      "X-Requested-With",
    ],
    optionsSuccessStatus: 204,
  });
};

export default corsOptions;
