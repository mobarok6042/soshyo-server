import mongoose from "mongoose";
import { createApp } from "./app.js";
import { createAuth } from "./auth/auth.js";
import { loadEnv } from "./config/env.js";

/** Reads the settings, connects to MongoDB and builds the app. Used locally, on Vercel and by the seed. */
export async function bootstrap() {
  const env = loadEnv();
  await mongoose.connect(env.MONGODB_URI, {
    dbName: env.MONGODB_DB_NAME,
    serverSelectionTimeoutMS: 10_000,
  });
  const auth = createAuth(env, mongoose.connection);
  return { env, auth, app: createApp(env, auth) };
}
