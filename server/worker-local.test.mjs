// Same v4 scenario as protocol.test.mjs, against the real Worker/DO transport.
// Local-only: never reads POSTECH_SERVER or contacts a production world.
import assert from "node:assert/strict";
import { randomInt } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import test from "node:test";
import WebSocket from "ws";

import { freePort, startWorker } from "./worker-local-harness.mjs";
const origin = "https://yj-yu.github.io";
function connect(port) {
  const socket = new WebSocket("ws://127.0.0.1:" + port + "/ws", { origin, handshakeTimeout: 10000 });
  const inbox = [];
  let failed = false;
  socket.on("error", () => { failed = true; });
  socket.on("message", data => {
    const text = data.toString();
    if (text === "pong") { inbox.push({ t: "pong" }); return; }
    try { inbox.push(JSON.parse(text)); } catch { failed = true; }
  });
  return {
    async ready() {
      const until = Date.now() + 10000;
      while (socket.readyState === WebSocket.CONNECTING && !failed && Date.now() < until) await delay(25);
      assert.ok(!failed && socket.readyState === WebSocket.OPEN, "Local Worker WebSocket did not open");
    },
    send(message) { socket.send(JSON.stringify(message)); },
    ping() { socket.send("ping"); },
    async take(type, matches = () => true) {
      const until = Date.now() + 10000;
      while (Date.now() < until) {
        const i = inbox.findIndex(m => m.t === type && matches(m));
        if (i !== -1) return inbox.splice(i, 1)[0];
        if (failed || socket.readyState !== WebSocket.OPEN) throw Error("Local socket closed while waiting for " + type);
        await delay(25);
      }
      throw Error("Local Worker message timeout: " + type);
    },
    async close() {
      if (socket.readyState === WebSocket.CLOSED) return;
      const done = new Promise(resolve => socket.once("close", resolve));
      socket.terminate();
      await done;
    }
  };
}
function testPin() {
  let pin;
  do { pin = String(randomInt(100000, 1000000)); } while (/^(\d)\1+$/.test(pin) || pin === "123456");
  return pin;
}
test("isolated Worker v4: two sockets, origin policy, save and restart recovery", { timeout: 150000 }, async () => {
  const storage = await mkdtemp(join(tmpdir(), "postech-worker-test-"));
  const clients = [];
  let worker;
  try {
    let port = await freePort();
    worker = startWorker(port, storage);
    await worker.ready();
    // A real upgrade attempt from an unrelated origin must be rejected.
    const blocked = new WebSocket("ws://127.0.0.1:" + port + "/ws", { origin: "https://example.invalid", handshakeTimeout: 5000 });
    try {
      const status = await new Promise((resolve, reject) => {
        blocked.once("unexpected-response", (_request, response) => { response.resume(); resolve(response.statusCode); });
        blocked.once("open", () => reject(Error("Unexpected foreign-origin upgrade")));
        blocked.once("error", () => reject(Error("Foreign-origin probe failed without HTTP status")));
      });
      assert.equal(status, 403);
    } finally { blocked.terminate(); }
    const a = connect(port), b = connect(port);
    clients.push(a, b);
    await Promise.all([a.ready(), b.ready()]);
    for (const c of [a, b]) {
      c.send({ t: "hello", v: 4, ch: 1 });
      assert.equal((await c.take("welcome")).v, 4);
    }
    a.send({ t: "create", name: "테스트가", pin: testPin(), x: 10, z: 10 });
    const created = await a.take("created");
    b.send({ t: "create", name: "테스트나", pin: testPin(), x: 20, z: 20 });
    const second = await b.take("created");
    assert.ok(created.you?.id && created.tok && second.you?.id && created.you.id !== second.you.id, "Two distinct test identities required");
    a.ping();
    await a.take("pong");
    a.send({ t: "p", x: 12, z: 12, mv: 1 });
    await b.take("ps", m => m.a.some(p => p[0] === created.you.id));
    b.send({ t: "chat", m: "안녕하세요" });
    await a.take("chat", m => m.m === "안녕하세요");
    a.send({ t: "save", base: 0, blob: JSON.stringify({ format: "postech-rpg-save", version: 2, ext: { postech: { visits: ["pond"] } } }) });
    assert.ok((await a.take("saved")).at, "Save acknowledgement required");
    await Promise.all([a.close(), b.close()]);
    await worker.stop();
    worker = null;
    // New process, same private DO SQLite directory; a different port prevents stale-server success.
    port = await freePort();
    worker = startWorker(port, storage);
    await worker.ready();
    const resumed = connect(port);
    clients.push(resumed);
    await resumed.ready();
    resumed.send({ t: "hello", v: 4, tok: created.tok });
    const welcome = await resumed.take("welcome");
    assert.ok(welcome.you?.id === created.you.id, "Token must resume original identity after restart");
    assert.ok(JSON.parse(welcome.you.save).ext.postech.visits.includes("pond"), "Persisted visit must survive restart");
  } finally {
    await Promise.allSettled(clients.map(c => c.close()));
    try { if (worker) await worker.stop(); }
    finally { await rm(storage, { recursive: true, force: true }); }
  }
});
