import express, { Router, type RequestHandler } from "express";
import { verifyUser } from "../../middlewares/verify-role.js";
import { createPaymentController, listMine } from "./payment.controller.js";
import type { SslCommerz } from "./sslcommerz.js";

/** Called by SSLCommerz, which posts form data and has no login token. */
export function paymentCallbackRoutes(gateway: SslCommerz, clientUrl: string) {
  const controller = createPaymentController(gateway, clientUrl);
  const router = Router();
  router.use(express.urlencoded({ extended: false }));
  router.post("/success", controller.success);
  router.post("/fail", controller.fail);
  router.post("/cancel", controller.cancel);
  router.post("/ipn", controller.ipn);
  return router;
}

export function paymentRoutes(verifyToken: RequestHandler) {
  const router = Router();
  router.get("/my", verifyToken, verifyUser, listMine);
  return router;
}
