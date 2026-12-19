import pino from "pino";

const isProd = process.env.NODE_ENV === "production";
const isTest = process.env.NODE_ENV === "test";

export const logger = pino({
  level: process.env.LOG_LEVEL || (isTest ? "silent" : isProd ? "info" : "debug"),
  redact: {
    paths: [
      "req.headers.authorization",
      "*.password",
      "*.token",
      "*.resetToken",
      "*.resetPasswordToken",
      "*.GEMINI_API_KEY",
      "*.SMTP_PASS",
    ],
    censor: "[REDACTED]",
  },
  base: {
    service: "kynara-backend",
    env: process.env.NODE_ENV || "development",
  },
});

export default logger;
