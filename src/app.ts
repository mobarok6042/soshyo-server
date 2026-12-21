import { toNodeHandler } from "better-auth/node";
import cors from "cors";
import express from "express";
import type { Auth } from "./auth/auth.js";
import type { Env } from "./config/env.js";
import { errorHandler } from "./middlewares/error-handler.js";
import { createVerifyToken } from "./middlewares/verify-token.js";
import { aiRoutes } from "./modules/ai/ai.route.js";
import { createAiService } from "./modules/ai/ai.service.js";
import { batchRoutes } from "./modules/batch/batch.route.js";
import { cropRoutes } from "./modules/crop/crop.route.js";
import { orderRoutes } from "./modules/order/order.route.js";
import { paymentCallbackRoutes, paymentRoutes } from "./modules/payment/payment.route.js";
import { createSslCommerz } from "./modules/payment/sslcommerz.js";
import { createStripeGateway } from "./modules/payment/stripe.js";
import { adminRoutes, buyerRoutes, operatorRoutes } from "./modules/stats/dashboard.route.js";
import { uploadRoutes } from "./modules/upload/upload.route.js";
import { accountRoutes } from "./modules/user/user.route.js";

export function createApp(env: Env, auth: Auth) {
  const app = express();
  const verifyToken = createVerifyToken(auth);
  const gateways = { sslcommerz: createSslCommerz(env), stripe: createStripeGateway(env) };

  app.disable("x-powered-by");
  app.use(cors({ origin: env.CLIENT_URL, credentials: true }));

  // BetterAuth reads its own request bodies, so it must be mounted before express.json().
  app.all("/api/auth/*splat", toNodeHandler(auth));
  // Stripe signs the raw request body, so this must also come before express.json().
  app.use("/api/payment", paymentCallbackRoutes(gateways, env.CLIENT_URL));
  app.use(express.json());

  app.get("/", (_req, res) => {
    res.json({ message: "Soshyo API is running" });
  });
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.use("/api/crops", cropRoutes(verifyToken));
  app.use("/api/batches", batchRoutes(verifyToken));
  app.use("/api/orders", orderRoutes(verifyToken, gateways));
  app.use("/api/payments", paymentRoutes(verifyToken));
  app.use("/api/ai", aiRoutes(verifyToken, createAiService(env)));
  app.use("/api/uploads", uploadRoutes(verifyToken, env));
  app.use("/api/account", accountRoutes(verifyToken, auth));
  app.use("/api/buyer", buyerRoutes(verifyToken));
  app.use("/api/operator", operatorRoutes(verifyToken));
  app.use("/api/admin", adminRoutes(verifyToken));

  app.use((_req, res) => {
    res.status(404).json({ message: "Route not found" });
  });
  app.use(errorHandler);

  return app;
}
