import type { RequestHandler } from "express";
import type { Gateways } from "../payment/payment.controller.js";
import * as service from "./order.service.js";

export const create =
  (gateways: Gateways): RequestHandler =>
  async (req, res) => {
    res.status(201).json(await service.placeOrder(req.account!, service.orderInput.parse(req.body), gateways));
  };
export const listMine: RequestHandler = async (req, res) => {
  res.json(await service.listMyOrders(req.user!.email, req.query.status));
};
export const review: RequestHandler<{ tranId: string }> = async (req, res) => {
  res.json(await service.reviewOrder(req.user!.email, req.params.tranId, service.reviewInput.parse(req.body)));
};
export const getMine: RequestHandler<{ tranId: string }> = async (req, res) => {
  res.json(await service.getMyOrder(req.user!.email, req.params.tranId));
};
