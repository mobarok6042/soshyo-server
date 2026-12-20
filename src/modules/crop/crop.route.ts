import { Router, type RequestHandler } from "express";
import { verifyAdmin } from "../../middlewares/verify-role.js";
import * as controller from "./crop.controller.js";

export function cropRoutes(verifyToken: RequestHandler) {
  const router = Router();
  router.get("/", controller.listActive);
  router.post("/", verifyToken, verifyAdmin, controller.create);
  router.patch("/:id", verifyToken, verifyAdmin, controller.update);
  router.delete("/:id", verifyToken, verifyAdmin, controller.remove);
  return router;
}
