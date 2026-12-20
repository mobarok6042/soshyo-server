import { toNodeHandler } from "better-auth/node";
import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import type { Auth } from "./auth/auth.js";
import type { Env } from "./config/env.js";

export function createApp(env: Env, auth: Auth) {
  const app = express();
  app.disable("x-powered-by");
  app.use(cors({ origin: env.CLIENT_URL, credentials: true }));

  // BetterAuth reads its own request bodies, so it must be mounted before express.json().
  app.all("/api/auth/*splat", toNodeHandler(auth));
  app.use(express.json());

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  // Feature routers (src/modules/<feature>) are mounted here.

  app.use((_req: Request, res: Response) => {
    res.status(404).json({ message: "Route not found" });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error("Unhandled error:", err);
    res.status(500).json({ message: "Something went wrong" });
  });

  return app;
}
