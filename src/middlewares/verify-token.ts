import type { RequestHandler } from "express";
import type { Auth } from "../auth/auth.js";

/** Checks the "Authorization: Bearer <token>" header and sets req.user. Otherwise 401. */
export function createVerifyToken(auth: Auth): RequestHandler {
  return async (req, res, next) => {
    const token = req.headers.authorization?.match(/^Bearer (\S+)$/i)?.[1];
    const { payload } = token ? await auth.api.verifyJWT({ body: { token } }) : { payload: null };

    if (typeof payload?.email !== "string") {
      res.status(401).json({ message: "Unauthorized" });
      return;
    }
    req.user = { email: payload.email };
    next();
  };
}
