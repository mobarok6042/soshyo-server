import type { RequestHandler } from "express";
import * as service from "./user.service.js";

export const list: RequestHandler = async (req, res) => {
  res.json(await service.listUsers(req.query.role));
};
export const setVerified: RequestHandler<{ id: string }> = async (req, res) => {
  const { isVerified } = service.verifyInput.parse(req.body);
  res.json(await service.setVerified(req.params.id, isVerified));
};
