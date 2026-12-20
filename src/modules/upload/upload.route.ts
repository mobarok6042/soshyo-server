import { createHash } from "node:crypto";
import { Router, type RequestHandler } from "express";
import type { Env } from "../../config/env.js";
import { HttpError } from "../../utils/http-error.js";

/**
 * Signs one image upload. The browser then sends the file straight to Cloudinary,
 * so the API secret never leaves this server.
 */
export function uploadRoutes(verifyToken: RequestHandler, env: Env) {
  const router = Router();
  router.post("/signature", verifyToken, (_req, res) => {
    const { CLOUDINARY_CLOUD_NAME: cloudName, CLOUDINARY_API_KEY: apiKey, CLOUDINARY_API_SECRET: secret } = env;
    if (!cloudName || !apiKey || !secret) {
      throw new HttpError(503, "Photo upload is not available right now. Paste an image link instead.");
    }
    const signed = {
      allowed_formats: "jpg,png,webp",
      folder: "soshyo",
      timestamp: String(Math.floor(Date.now() / 1000)),
    };
    const toSign = Object.entries(signed).map(([key, value]) => `${key}=${value}`).join("&");
    const signature = createHash("sha1").update(toSign + secret).digest("hex");
    res.json({
      url: `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
      fields: { ...signed, api_key: apiKey, signature },
    });
  });
  return router;
}
