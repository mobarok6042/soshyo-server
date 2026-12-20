import { Router, type RequestHandler } from "express";
import { verifyAdmin, verifyOperator, verifyUser } from "../../middlewares/verify-role.js";
import * as batches from "../batch/batch.controller.js";
import * as crops from "../crop/crop.controller.js";
import * as payments from "../payment/payment.controller.js";
import * as users from "../user/user.controller.js";
import * as stats from "./stats.controller.js";

export function buyerRoutes(verifyToken: RequestHandler) {
  const router = Router();
  router.get("/stats", verifyToken, verifyUser, stats.buyer);
  return router;
}

export function operatorRoutes(verifyToken: RequestHandler) {
  const router = Router();
  router.use(verifyToken, verifyOperator);
  router.get("/stats", stats.operator);
  router.get("/batches", batches.listMine);
  return router;
}

export function adminRoutes(verifyToken: RequestHandler) {
  const router = Router();
  router.use(verifyToken, verifyAdmin);
  router.get("/stats", stats.admin);
  router.get("/crops", crops.listAll);
  router.get("/users", users.list);
  router.patch("/users/:id/verify", users.setVerified);
  router.get("/batches", batches.listAll);
  router.get("/payments", payments.listAll);
  return router;
}
