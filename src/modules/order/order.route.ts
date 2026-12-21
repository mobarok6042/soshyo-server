import { Router, type RequestHandler } from "express";
import { verifyUser } from "../../middlewares/verify-role.js";
import type { Gateways } from "../payment/payment.controller.js";
import * as controller from "./order.controller.js";

export function orderRoutes(verifyToken: RequestHandler, gateways: Gateways) {
  const router = Router();
  router.post("/", verifyToken, verifyUser, controller.create(gateways));
  router.get("/my", verifyToken, verifyUser, controller.listMine);
  router.get("/my/:tranId", verifyToken, verifyUser, controller.getMine);
  router.patch("/my/:tranId/review", verifyToken, verifyUser, controller.review);
  return router;
}
