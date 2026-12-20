import { bootstrap } from "./bootstrap.js";

bootstrap()
  .then(({ app, env }) => {
    const server = app.listen(env.PORT, () => {
      console.info(`Soshyo API listening on http://localhost:${env.PORT}`);
    });
    // Longer than the Next.js proxy keeps idle connections, so it never reuses a closed one.
    server.keepAliveTimeout = 75_000;
  })
  .catch((err: unknown) => {
    console.error("Failed to start:", err instanceof Error ? err.message : err);
    process.exit(1);
  });
