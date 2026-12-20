import { Router, type RequestHandler } from "express";
import { verifyUser } from "../../middlewares/verify-role.js";
import type { SslCommerz } from "../payment/sslcommerz.js";
import * as controller from "./order.controller.js";

export function orderRoutes(verifyToken: RequestHandler, gateway: SslCommerz) {
  const router = Router();
  router.post("/", verifyToken, verifyUser, controller.create(gateway));
  router.get("/my", verifyToken, verifyUser, controller.listMine);
  router.get("/my/:tranId", verifyToken, verifyUser, controller.getMine);
  router.patch("/my/:tranId/review", verifyToken, verifyUser, controller.review);
  return router;
}
