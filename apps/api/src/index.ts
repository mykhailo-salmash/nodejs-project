import { buildApp } from "./app.js";
import { checkDatabase, runMigrations } from "./shared/db/index.js";
import { log } from "./shared/logger/index.js";

const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? "127.0.0.1";
try {
  await checkDatabase();
  await runMigrations();
  log("system", "database ready");
  const app = buildApp();
  await app.listen({ port, host });
} catch {
  log("system", "startup failed", { errorCode: "SERVICE_UNAVAILABLE" });
  process.exit(1);
}
