import { Router, type RequestHandler } from "express";
import { requireVerifiedOperator, verifyOperator } from "../../middlewares/verify-role.js";
import * as controller from "./batch.controller.js";

export function batchRoutes(verifyToken: RequestHandler) {
  const router = Router();
  router.get("/", controller.list);
  router.get("/:id", controller.getOne);
  router.get("/:id/orders", verifyToken, verifyOperator, controller.listOrders);
  router.post("/", verifyToken, verifyOperator, requireVerifiedOperator, controller.create);
  router.patch("/:id", verifyToken, verifyOperator, requireVerifiedOperator, controller.update);
  router.patch("/:id/status", verifyToken, verifyOperator, requireVerifiedOperator, controller.changeStatus);
  router.delete("/:id", verifyToken, verifyOperator, requireVerifiedOperator, controller.remove);
  return router;
}
