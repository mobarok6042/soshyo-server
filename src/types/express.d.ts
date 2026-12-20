import type { UserDocument } from "../modules/user/user.model.js";

declare global {
  namespace Express {
    interface Request {
      /** Set by verifyToken. */
      user?: { email: string };
      /** Set by verifyUser, verifyOperator and verifyAdmin: the account as it is in the database now. */
      account?: UserDocument;
    }
  }
}
