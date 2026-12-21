import express, { Router, type RequestHandler } from "express";
import { verifyUser } from "../../middlewares/verify-role.js";
import { createPaymentController, listMine, type Gateways } from "./payment.controller.js";

/**
 * Called by SSLCommerz and Stripe, which have no login token.
 * Must be mounted before express.json(), because the webhook needs its raw body.
 */
export function paymentCallbackRoutes(gateways: Gateways, clientUrl: string) {
  const controller = createPaymentController(gateways, clientUrl);
  const router = Router();
  router.get("/methods", controller.methods);

  router.get("/stripe/success", controller.stripeSuccess);
  router.get("/stripe/cancel", controller.stripeCancel);
  router.post("/stripe/webhook", express.raw({ type: "application/json" }), controller.stripeWebhook);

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
