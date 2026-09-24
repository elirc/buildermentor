// Runtime check of INC-005's mechanism with the repo's installed pg-boss 10.4.2.
// Scaled down: expireInSeconds 3 (branch uses 90), handler takes 8 s (a slow gen_design chain),
// retryDelay 1 (branch uses 30). Same option shape as GENERATE_JOB_OPTS on the incident branch.
import PgBoss from "file:///C:/Users/Owner/Desktop/buildermentor/apps/api/node_modules/pg-boss/src/index.js";

const t0 = Date.now();
const log = (...a) => console.log(`${((Date.now() - t0) / 1000).toFixed(1)}s`, ...a);

const boss = new PgBoss({ connectionString: "postgres://shipshape:shipshape@localhost:55439/shipshape", schema: "pgboss" });
boss.on("error", (e) => log("pg-boss error", e.message));
await boss.start();
await boss.createQueue("generate-items").catch(() => {});

let running = 0, maxRunning = 0, inserts = 0, run = 0;
await boss.work("generate-items", { pollingIntervalSeconds: 0.5 }, async ([job]) => {
  const myRun = ++run;
  running++; maxRunning = Math.max(maxRunning, running);
  log(`handler start job=${job.id.slice(0, 8)} run=${myRun} concurrent=${running}`);
  await new Promise((r) => setTimeout(r, 8000)); // stands in for 3 sequential LLM calls
  inserts++;
  log(`items inserted job=${job.id.slice(0, 8)} run=${myRun} (after pg-boss gave up on this run)`);
  running--;
});

const id = await boss.send("generate-items", { userId: "u1", topicId: "sd.queues.backpressure" },
  { retryLimit: 3, retryDelay: 1, retryBackoff: false, expireInSeconds: 3 });
log("sent", id.slice(0, 8));

await new Promise((r) => setTimeout(r, 40000));
const job = await boss.getJobById("generate-items", id);
log(`final state=${job.state} retryCount=${job.retryCount} output=${JSON.stringify(job.output)?.slice(0, 80)}`);
log(`handler runs=${run} inserts=${inserts} maxConcurrentForOneJob=${maxRunning}`);
await boss.stop({ graceful: false, wait: false });
process.exit(0);
