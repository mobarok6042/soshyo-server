import "dotenv/config";
import { z } from "zod";

const optionalSecret = z.string().min(1).optional();

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),

    CLIENT_URL: z.url().default("http://localhost:3000"),
    SERVER_URL: z.url().default("http://localhost:5000"),

    MONGODB_URI: z.string().startsWith("mongodb", "must be a MongoDB connection string"),
    MONGODB_DB_NAME: z.string().min(1).default("soshyo"),
    BETTER_AUTH_SECRET: z.string().min(32, "must be at least 32 characters"),

    // Optional: a feature without its keys answers 503, and everything else keeps working.
    GOOGLE_CLIENT_ID: optionalSecret,
    GOOGLE_CLIENT_SECRET: optionalSecret,
    SSLCOMMERZ_STORE_ID: optionalSecret,
    SSLCOMMERZ_STORE_PASSWORD: optionalSecret,
    SSLCOMMERZ_IS_LIVE: z.enum(["true", "false"]).default("false").transform((v) => v === "true"),
    // Test keys only: Soshyo is a demo and must never take real money.
    STRIPE_SECRET_KEY: z.string().regex(/^(sk|rk)_test_/, "must be a test key that starts with sk_test_").optional(),
    STRIPE_WEBHOOK_SECRET: z.string().startsWith("whsec_", "must start with whsec_").optional(),
    GEMINI_API_KEY: optionalSecret,
    GEMINI_MODEL: z.string().min(1).default("gemini-3.5-flash-lite"),
    GEMINI_BACKUP_MODEL: z.string().min(1).default("gemini-3.1-flash-lite"),
    CLOUDINARY_CLOUD_NAME: optionalSecret,
    CLOUDINARY_API_KEY: optionalSecret,
    CLOUDINARY_API_SECRET: optionalSecret,
  })
  .superRefine((env, ctx) => {
    const pairs = [
      ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"],
      ["SSLCOMMERZ_STORE_ID", "SSLCOMMERZ_STORE_PASSWORD"],
    ] as const;
    for (const [a, b] of pairs) {
      if (Boolean(env[a]) !== Boolean(env[b])) {
        ctx.addIssue({ code: "custom", path: [env[a] ? b : a], message: `set both ${a} and ${b}, or neither` });
      }
    }
  });

export type Env = z.infer<typeof envSchema>;

/** Validates the environment once at startup. Errors name the variable, never its value. */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  // A blank line such as "GEMINI_API_KEY=" counts as not set.
  const filled = Object.fromEntries(Object.entries(source).filter(([, value]) => value !== ""));
  const parsed = envSchema.safeParse(filled);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Invalid environment configuration (see .env.example):\n${problems}`);
  }
  return parsed.data;
}
