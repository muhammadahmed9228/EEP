const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const cookieParser = require("cookie-parser");
const rateLimit = require("express-rate-limit");

const attendanceAccessRoutes = require("./modules/attendanceAccess/attendanceAccess.routes");
const healthRoutes = require("./modules/health/health.routes");
const authRoutes = require("./modules/auth/auth.routes");
const employeeRoutes = require(
  "./modules/employees/employee.routes"
);
const auditRoutes = require("./modules/audit/audit.routes");
const goalTemplateRoutes = require(
  "./modules/goals/goalTemplate.routes"
);
const goalPlanRoutes = require(
  "./modules/goals/goalPlan.routes"
);
const asanaStatsRoutes = require(
  "./modules/asanaStats/asanaStats.routes"
);
const wesRoutes = require("./modules/wes/wes.routes");
const attendanceRoutes = require(
  "./modules/attendance/attendance.routes"
);
const asanaOAuthRoutes = require(
  "./modules/asanaOAuth/asanaOAuth.routes"
);


//middlewares
const requireTrustedOrigin = require(
  "./middlewares/origin.middleware"
);

const notFound = require(
  "./middlewares/notFound.middleware"
);

const errorHandler = require(
  "./middlewares/error.middleware"
);

const app = express();
const performanceMonitoring = require('./utils/performance');
const { invalidateAfterMutation } = require('./utils/readCache');
app.use(performanceMonitoring.middleware);
app.use(invalidateAfterMutation);

// Trust Render / reverse-proxy headers for secure cookies & rate limiting.
app.set("trust proxy", 1);

const allowedOrigins = (process.env.CLIENT_URL || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

// Security
app.use(helmet());

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);

// Request parsers
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// General API rate limiting
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

app.use("/api", apiLimiter);

// Origin protection for modifying requests
app.use("/api", requireTrustedOrigin);

// Stricter rate limit for login
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

// API routes
app.use("/api/v1/health", healthRoutes);

app.use(
  "/api/v1/auth/google",
  loginLimiter
);
app.use(
  "/api/v1/auth/login",
  loginLimiter
);
app.use(
  "/api/v1/auth/set-password",
  loginLimiter
);

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/employees", employeeRoutes);
app.use("/api/v1/audit", auditRoutes);
app.use(
  "/api/v1/goal-library",
  goalTemplateRoutes
);
app.use("/api/v1/goal-plans", goalPlanRoutes);
app.use("/api/v1/asana-stats", asanaStatsRoutes);
app.use("/api/v1/wes", wesRoutes);
app.use("/api/v1/attendance", attendanceRoutes);
app.use("/api/v1/attendance-access", attendanceAccessRoutes);
app.use('/api/v1/attendance-identity', require('./modules/attendanceAccess/attendance-identity.routes'));
app.use("/api/v1/asana-oauth", asanaOAuthRoutes);


// Error handlers
app.use(notFound);
app.use(errorHandler);

module.exports = app;
