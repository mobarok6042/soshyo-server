import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { jwt } from "better-auth/plugins";
import type { Connection } from "mongoose";
import type { Env } from "../config/env.js";

export function createAuth(env: Env, connection: Connection) {
  const client = connection.getClient();
  const { GOOGLE_CLIENT_ID: clientId, GOOGLE_CLIENT_SECRET: clientSecret } = env;

  return betterAuth({
    appName: "Soshyo",
    baseURL: env.CLIENT_URL,
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: [env.CLIENT_URL],
    database: mongodbAdapter(client.db(env.MONGODB_DB_NAME), { client }),

    emailAndPassword: { enabled: true, minPasswordLength: 6 },
    ...(clientId && clientSecret ? { socialProviders: { google: { clientId, clientSecret } } } : {}),

    user: {
      modelName: "users",
      additionalFields: {
        role: { type: "string", required: false, defaultValue: "user" },
        phone: { type: "string", required: false },
        district: { type: "string", required: false },
        address: { type: "string", required: false },
        farmName: { type: "string", required: false },
        // input: false means a client can never set this; only an admin action can.
        isVerified: { type: "boolean", required: false, defaultValue: false, input: false },
      },
    },

    hooks: {
      // The register form checks these too, but only the server can enforce them.
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path !== "/sign-up/email") return;
        const { password, role, farmName } = ctx.body ?? {};
        if (typeof password !== "string" || !/[a-z]/.test(password) || !/[A-Z]/.test(password)) {
          throw new APIError("BAD_REQUEST", {
            message: "Password needs at least one uppercase and one lowercase letter.",
          });
        }
        if (role === "operator" && !(typeof farmName === "string" && farmName.trim())) {
          throw new APIError("BAD_REQUEST", { message: "Farm or group name is required." });
        }
      }),
    },

    databaseHooks: {
      user: {
        create: {
          // Anything other than "operator" (including "admin") is saved as "user".
          before: async (user) => ({
            data: { ...user, role: user.role === "operator" ? "operator" : "user" },
          }),
        },
        update: {
          // Role is chosen at registration only; a profile update must not change it.
          before: async (changes) => {
            if ("role" in changes) {
              throw new APIError("FORBIDDEN", { message: "Role cannot be changed." });
            }
          },
        },
      },
    },

    // Issues the Bearer token for protected API calls (GET /api/auth/token).
    // Its signing keys live in the database, so no JWT secret is needed.
    plugins: [jwt()],
  });
}

export type Auth = ReturnType<typeof createAuth>;
