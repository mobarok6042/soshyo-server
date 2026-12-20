import { z } from "zod";
import { HttpError } from "../../utils/http-error.js";
import { User, USER_ROLES } from "./user.model.js";

export const verifyInput = z.object({ isVerified: z.boolean() });

export async function listUsers(role: unknown) {
  const parsed = z.enum(USER_ROLES).safeParse(role);
  return User.find(parsed.success ? { role: parsed.data } : {}).sort({ createdAt: -1 }).lean();
}

export async function setVerified(id: string, isVerified: boolean) {
  const user = await User.findOneAndUpdate(
    { _id: id, role: "operator" },
    { isVerified },
    { returnDocument: "after" },
  );
  if (!user) throw new HttpError(404, "Operator not found");
  return user;
}
