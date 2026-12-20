import type { IncomingMessage, ServerResponse } from "node:http";
import { bootstrap } from "./bootstrap.js";

// One app and one MongoDB connection per warm function instance.
let started: ReturnType<typeof bootstrap> | undefined;

/** Vercel entry point: every request is routed here (see vercel.json). */
export default async function handler(req: IncomingMessage, res: ServerResponse) {
  try {
    started ??= bootstrap();
    const { app } = await started;
    app(req, res);
  } catch (err) {
    started = undefined; // try again on the next request
    console.error("Failed to start:", err instanceof Error ? err.message : err);
    res.statusCode = 500;
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({ message: "Something went wrong" }));
  }
}
