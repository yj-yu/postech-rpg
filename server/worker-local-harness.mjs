// Shared local-only Wrangler fixture, extracted from the verified Worker v4 restart test.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";
import { existsSync } from "node:fs";
import { isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";

const dir = fileURLToPath(new URL(".", import.meta.url));
const cli = fileURLToPath(new URL("./node_modules/wrangler/bin/wrangler.js", import.meta.url));
export async function freePort() {
  const listener = createServer();
  listener.listen(0, "127.0.0.1");
  await once(listener, "listening");
  const port = listener.address().port;
  await new Promise((resolve, reject) => listener.close(e => e ? reject(e) : resolve()));
  return port;
}
export function startWorker(port, storage, { parkingRides = false } = {}) {
  if (parkingRides && (!isAbsolute(storage) || existsSync(storage))) throw Error("Ride fixture requires a fresh absolute persistence directory");
  // Explicit local mode and temporary persistence; no Cloudflare credentials inherited.
  const env = { ...process.env, CI: "true", WRANGLER_SEND_METRICS: "false" };
  for (const key of Object.keys(env)) {
    if (/^(CLOUDFLARE_|CF_|POSTECH_SERVER$|ADMIN_KEY$|PRESIDENT_KEY$)/i.test(key)) delete env[key];
  }
  const child = spawn(process.execPath, [cli, "dev", "--local", "--ip", "127.0.0.1",
    "--port", String(port), "--persist-to", storage,
    ...(parkingRides ? ["--config", "wrangler.parking-test.toml"] : [])], {
    cwd: dir, env, stdio: "ignore", detached: true
  });
  let failed = false;
  child.on("error", () => { failed = true; });
  const exited = new Promise(resolve => child.once("close", resolve));
  return {
    async ready() {
      const until = Date.now() + 45000;
      while (Date.now() < until) {
        if (failed || child.exitCode !== null || child.signalCode !== null) throw Error("Local Worker exited before readiness");
        try {
          const response = await fetch("http://127.0.0.1:" + port + "/health", { signal: AbortSignal.timeout(1000) });
          const data = await response.json();
          if (response.ok && data.ok && data.v === 4 && /^postech-v4-/.test(data.build)) return;
        } catch { /* local startup */ }
        await delay(200);
      }
      throw Error("Local POSTECH Worker health did not become ready");
    },
    async stop() {
      if (!child.pid) return;
      try { process.kill(-child.pid, "SIGTERM"); } catch (e) { if (e.code !== "ESRCH") throw e; }
      const stopped = await Promise.race([exited.then(() => true), delay(5000, false, { ref: false })]);
      if (!stopped) {
        try { process.kill(-child.pid, "SIGKILL"); } catch (e) { if (e.code !== "ESRCH") throw e; }
        await exited;
      }
    }
  };
}
