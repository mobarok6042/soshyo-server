import { Router, type RequestHandler } from "express";
import { requireVerifiedOperator, verifyOperator, verifyUser } from "../../middlewares/verify-role.js";
import { createAiController } from "./ai.controller.js";
import type { AiService } from "./ai.service.js";

export function aiRoutes(verifyToken: RequestHandler, service: AiService) {
  const controller = createAiController(service);
  const router = Router();
  router.post("/chat", verifyToken, verifyUser, controller.chat);
  router.post("/describe", verifyToken, verifyOperator, requireVerifiedOperator, controller.describe);
  return router;
}
