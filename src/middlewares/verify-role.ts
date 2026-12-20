import type { RequestHandler } from "express";
import { User } from "../modules/user/user.model.js";

/**
 * Must run after verifyToken. The role comes from the database, not the token,
 * so a change made by the admin takes effect on the next request.
 */
function verifyRole(role: User["role"]): RequestHandler {
  return async (req, res, next) => {
    if (!req.user) {
      res.status(401).json({ message: "Unauthorized" });
      return;
    }
    const account = await User.findOne({ email: req.user.email });
    if (account?.role !== role) {
      res.status(403).json({ message: "Forbidden" });
      return;
    }
    req.account = account;
    next();
  };
}

export const verifyUser = verifyRole("user");
export const verifyOperator = verifyRole("operator");
export const verifyAdmin = verifyRole("admin");

/** Must run after verifyOperator. Use it on routes that create or change a batch. */
export const requireVerifiedOperator: RequestHandler = (req, res, next) => {
  if (!req.account?.isVerified) {
    res.status(403).json({ message: "Your account is waiting for admin verification." });
    return;
  }
  next();
};
