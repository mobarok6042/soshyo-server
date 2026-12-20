import { model, Schema, type InferSchemaType } from "mongoose";

export const USER_ROLES = ["user", "operator", "admin"] as const;

/**
 * Reads and updates the "users" collection that BetterAuth owns.
 * Accounts are created by BetterAuth (src/auth/auth.ts), never with User.create().
 */
const userSchema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true },
    image: String,
    role: { type: String, enum: USER_ROLES, default: "user", required: true },
    phone: String,
    district: String,
    address: String,
    farmName: String,
    isVerified: { type: Boolean, default: false, required: true },
    createdAt: { type: Date, required: true },
  },
  { collection: "users", versionKey: false },
);

export type User = InferSchemaType<typeof userSchema>;
export const User = model("User", userSchema);
export type UserDocument = InstanceType<typeof User>;
