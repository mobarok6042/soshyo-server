import { APIError } from "better-auth/api";
import { z } from "zod";
import type { Auth } from "../../auth/auth.js";
import { HttpError } from "../../utils/http-error.js";
import { User, USER_ROLES } from "./user.model.js";

export const verifyInput = z.object({ isVerified: z.boolean() });
export const passwordInput = z.object({
  password: z
    .string()
    .min(6, "needs at least 6 characters")
    .max(128, "is too long")
    .regex(/[A-Z]/, "needs an uppercase letter")
    .regex(/[a-z]/, "needs a lowercase letter"),
});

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

/** Gives an account that only uses Google a password too. It never replaces an existing password. */
export async function setPassword(auth: Auth, headers: Headers, email: string, newPassword: string) {
  const session = await auth.api.getSession({ headers });
  if (session?.user.email !== email) throw new HttpError(401, "Please log in again.");
  try {
    await auth.api.setPassword({ headers, body: { newPassword } });
  } catch (err) {
    if (err instanceof APIError && err.body?.code === "PASSWORD_ALREADY_SET") {
      throw new HttpError(409, "This account already has a password.");
    }
    throw err;
  }
}
