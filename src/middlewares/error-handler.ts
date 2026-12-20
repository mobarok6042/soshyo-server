import type { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";
import { ZodError } from "zod";
import { HttpError } from "../utils/http-error.js";

function describe(err: unknown): { status: number; message: string } | null {
  if (err instanceof HttpError) return { status: err.status, message: err.message };
  if (err instanceof ZodError) {
    const issue = err.issues[0];
    const field = issue?.path.join(".");
    return { status: 400, message: field ? `${field}: ${issue?.message}` : (issue?.message ?? "Invalid request") };
  }
  if (err instanceof mongoose.Error.ValidationError) return { status: 400, message: err.message };
  if (err instanceof mongoose.Error.CastError) return { status: 400, message: `Invalid ${err.path}` };
  if (err && typeof err === "object") {
    if ("code" in err && err.code === 11000) return { status: 409, message: "This already exists." };
    // Malformed JSON and similar request errors raised by Express itself.
    if ("status" in err && typeof err.status === "number" && err.status >= 400 && err.status < 500) {
      return { status: err.status, message: "Invalid request" };
    }
  }
  return null;
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  const known = describe(err);
  if (!known) console.error("Unhandled error:", err);
  res.status(known?.status ?? 500).json({ message: known?.message ?? "Something went wrong" });
}
