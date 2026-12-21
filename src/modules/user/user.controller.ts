import { fromNodeHeaders } from "better-auth/node";
import type { RequestHandler } from "express";
import type { Auth } from "../../auth/auth.js";
import * as service from "./user.service.js";

export const list: RequestHandler = async (req, res) => {
  res.json(await service.listUsers(req.query.role));
};
export const setVerified: RequestHandler<{ id: string }> = async (req, res) => {
  const { isVerified } = service.verifyInput.parse(req.body);
  res.json(await service.setVerified(req.params.id, isVerified));
};
export const setPassword =
  (auth: Auth): RequestHandler =>
  async (req, res) => {
    const { password } = service.passwordInput.parse(req.body);
    await service.setPassword(auth, fromNodeHeaders(req.headers), req.user!.email, password);
    res.status(204).end();
  };
