import { bootstrap } from "./bootstrap.js";

bootstrap()
  .then(({ app, env }) => {
    app.listen(env.PORT, () => {
      console.info(`Soshyo API listening on http://localhost:${env.PORT}`);
    });
  })
  .catch((err: unknown) => {
    console.error("Failed to start:", err instanceof Error ? err.message : err);
    process.exit(1);
  });
