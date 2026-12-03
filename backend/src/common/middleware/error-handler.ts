import type { NextFunction, Request, Response } from "express";
import { isProd } from "../config/env.js";
import ApiError from "../utils/api-error.js";

type AnyErr = Error & { type?: string };

export const errorHandler = (err: AnyErr, req: Request, res: Response, next: NextFunction) => {
  if (res.headersSent) {
    console.error(`Error after response started on ${req.method} ${req.originalUrl}:`, err);
    return next(err);
  }

  if (err instanceof ApiError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...(err.issues ? { issues: err.issues } : {}),
    });
  }

  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ success: false, message: "Malformed JSON body" });
  }
  if (err.type === "entity.too.large") {
    return res.status(413).json({ success: false, message: "Request body too large" });
  }

  console.error(`Unhandled error on ${req.method} ${req.originalUrl}:`, err);
  const body: Record<string, unknown> = {
    success: false,
    message: isProd ? "Internal server error" : err.message || "Internal server error",
  };
  if (!isProd) body.stack = err.stack;
  return res.status(500).json(body);
};
