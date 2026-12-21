import { Router, type RequestHandler } from "express";
import type { Auth } from "../../auth/auth.js";
import * as controller from "./user.controller.js";

export function accountRoutes(verifyToken: RequestHandler, auth: Auth) {
  const router = Router();
  router.post("/password", verifyToken, controller.setPassword(auth));
  return router;
}
