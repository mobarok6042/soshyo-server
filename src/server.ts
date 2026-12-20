import mongoose from "mongoose";
import { createApp } from "./app.js";
import { createAuth } from "./auth/auth.js";
import { loadEnv } from "./config/env.js";

async function main() {
  const env = loadEnv();
  await mongoose.connect(env.MONGODB_URI, {
    dbName: env.MONGODB_DB_NAME,
    serverSelectionTimeoutMS: 10_000,
  });

  const app = createApp(env, createAuth(env, mongoose.connection));
  app.listen(env.PORT, () => {
    console.info(`Soshyo API listening on http://localhost:${env.PORT}`);
  });
}

main().catch((err: unknown) => {
  console.error("Failed to start:", err instanceof Error ? err.message : err);
  process.exit(1);
});
