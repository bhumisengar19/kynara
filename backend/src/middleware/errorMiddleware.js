import crypto from "crypto";
import logger from "../utils/logger.js";

export const requestIdMiddleware = (req, res, next) => {
  const reqId = req.headers["x-request-id"] || crypto.randomUUID();
  req.id = reqId;
  res.setHeader("X-Request-Id", reqId);
  next();
};

export const requestLoggerMiddleware = (req, res, next) => {
  const start = Date.now();
  res.on("finish", () => {
    const durationMs = Date.now() - start;
    logger.info({
      requestId: req.id,
      method: req.method,
      url: req.originalUrl || req.url,
      statusCode: res.statusCode,
      durationMs,
    }, "http_request");
  });
  next();
};

export const errorHandler = (err, req, res, _next) => {
  const statusCode = err.statusCode || (res.statusCode >= 400 ? res.statusCode : 500);
  logger.error({
    requestId: req.id,
    method: req.method,
    url: req.originalUrl || req.url,
    statusCode,
    errMessage: err.message,
    ...(process.env.NODE_ENV !== "production" && { stack: err.stack }),
  }, "unhandled_error");

  res.status(statusCode).json({
    message: statusCode >= 500 && process.env.NODE_ENV === "production"
      ? "Internal server error"
      : err.message || "Internal server error",
    requestId: req.id,
  });
};
