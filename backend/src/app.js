import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import authRoutes from "./routes/authRoutes.js";
import chatRoutes from "./routes/chatRoutes.js";
import projectRoutes from "./routes/projectRoutes.js";
import appRoutes from "./routes/appRoutes.js";
import uploadRoutes from "./routes/uploadRoutes.js";
import learnerRoutes from "./routes/learnerRoutes.js";
import evalRoutes from "./routes/evalRoutes.js";
import {
  requestIdMiddleware,
  requestLoggerMiddleware,
  errorHandler,
} from "./middleware/errorMiddleware.js";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

app.use(requestIdMiddleware);
app.use(requestLoggerMiddleware);

const allowedOrigins = [
  "http://localhost:5173",
  "http://localhost:5174",
  "http://localhost:5175",
  "http://localhost:5176",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:5174",
  "http://127.0.0.1:5175",
  "http://127.0.0.1:5176",
  "http://localhost:5177",
  "http://127.0.0.1:5177",
  ...(process.env.FRONTEND_URL ? [process.env.FRONTEND_URL] : []),
];

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Request-Id"],
  })
);
app.use(express.json());
app.use("/api/auth", authRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/apps", appRoutes);
app.use("/api/upload", uploadRoutes);
app.use("/api/learner", learnerRoutes);
app.use("/api/eval", evalRoutes);

// Static Uploads Folder
app.use("/uploads", express.static(path.join(__dirname, "../uploads")));

app.get("/", (req, res) => {
  res.send("KYNARA API running 🚀");
});

app.get("/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    uptimeSeconds: Math.round(process.uptime()),
    dbState: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
  });
});

// 404 Handler
app.use((req, res) => {
  res.status(404).json({ message: "Route not found", requestId: req.id });
});

app.use(errorHandler);

export default app;
