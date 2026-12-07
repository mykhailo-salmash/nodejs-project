import { spawn } from "node:child_process";

const port = 32123;
const child = spawn(process.execPath, ["apps/api/dist/index.js"], {
  env: { ...process.env, PORT: String(port), HOST: "127.0.0.1" },
  stdio: "ignore",
});

let exited = false;
child.once("exit", () => {
  exited = true;
});

try {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    if (exited) throw new Error("API exited before /health became available");

    try {
      const response = await fetch(`http://127.0.0.1:${port}/health`);
      if (!response.ok)
        throw new Error(`Unexpected status: ${response.status}`);

      const body = await response.json();
      if (body.status !== "ok") throw new Error("Unexpected /health response");
      process.exitCode = 0;
      break;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }

  if (process.exitCode !== 0)
    throw new Error("Smoke test timed out waiting for /health");
} finally {
  child.kill("SIGTERM");
}
