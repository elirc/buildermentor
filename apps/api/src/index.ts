import fs from "node:fs";
import { buildServer } from "./server.js";
import { env, dataDir, sourcesDir, llmLogDir } from "./env.js";
import { migrate } from "./db/migrate.js";
import { seed } from "./db/seed.js";
import { startWorkers, stopBoss } from "./jobs/boss.js";

async function main() {
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(sourcesDir, { recursive: true });
  fs.mkdirSync(llmLogDir, { recursive: true });

  await migrate();
  await seed();

  const app = await buildServer();
  await startWorkers();

  await app.listen({ port: env.PORT, host: "127.0.0.1" });
  console.log(`ShipShape API on http://127.0.0.1:${env.PORT} (LLM provider: ${env.LLM_PROVIDER})`);

  const shutdown = async () => {
    await stopBoss();
    await app.close();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
