/* 로컬, VPS용 실행: node node.js  (PORT=8787, DATA=./data.json, STATIC=.., ADMIN_KEY=운영 키)
   ws 패키지 필요: npm i ws */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { finished } from "node:stream/promises";
import { WebSocketServer } from "ws";
import { World } from "./world.js";
import { parkingRelease } from "./parking-release.mjs";
import { validateParkingRelease } from "./parking-catalog.mjs";
import { ADMIN_HTML } from "./admin.js";
import { staticHandler } from "./static-files.mjs";

const PORT = +(process.env.PORT || 8787);
const DATA = process.env.DATA || "./postech-data.json";
const STATIC = process.env.STATIC ? path.resolve(process.env.STATIC) : "";
const parking = validateParkingRelease(parkingRelease);
// Explicit isolated test entry only; never enable through a request or server variable.
const testParkingRides = process.argv.includes("--local-test-parking-rides");
if (testParkingRides && (PORT !== 0 || STATIC || process.env.ADMIN_KEY || process.env.PRESIDENT_KEY ||
    !process.env.DATA || !path.isAbsolute(DATA) || fs.existsSync(DATA) || fs.existsSync(DATA + ".tmp") || !parking.info)) {
  throw new Error("Local parking test requires an ephemeral port, fresh absolute save path, no static/admin access, and a trusted catalog");
}

// 변경을 2초간 모아 기존 JSON 형식으로 저장한다. 디스크 I/O 중에도 위치 메시지를 처리한다.
let db = {}; try { db = JSON.parse(fs.readFileSync(DATA, "utf8")); } catch (e) {}
// 큰 세이브 묶음(s:)은 올릴 때 한 번만 JSON 필드로 인코딩한다.
// 메타데이터는 기존처럼 메모리에서 수정되고, 디스크 파일은 같은 JSON 객체다.
const saveFields = new Map(), comma = Buffer.from(","), endObject = Buffer.from("}");
function setSave(key, value) {
  if (value === undefined) { saveFields.delete(key); return; }
  const prefix = JSON.stringify(key) + ":";
  saveFields.set(key, { data: Buffer.from(prefix + JSON.stringify(value)), offset: Buffer.byteLength(prefix) });
}
for (const key of Object.keys(db)) if (key.startsWith("s:")) {
  setSave(key, db[key]);
  delete db[key];
}
function readValue(key) {
  const field = saveFields.get(key);
  return field ? JSON.parse(field.data.toString("utf8", field.offset)) : db[key];
}
function* snapshotParts() {
  const meta = Buffer.from(JSON.stringify(db));
  if (!saveFields.size) { yield meta; return; }
  yield meta.subarray(0, -1);
  let needsComma = meta.length > 2;
  for (const { data } of saveFields.values()) {
    if (needsComma) yield comma;
    yield data;
    needsComma = true;
  }
  yield endObject;
}
async function writeSnapshot() {
  // 동일한 턴에 스냅샷의 버퍼 참조를 잡고 묶어서 쓴다. 쓰는 동안 들어온 변경은 다음 스냅샷에 담긴다.
  const file = fs.createWriteStream(DATA + ".tmp");
  const complete = finished(file);
  try {
    file.cork();
    for (const part of snapshotParts()) file.write(part);
    file.end();
  } catch (error) { file.destroy(error); }
  await complete;
  await fs.promises.rename(DATA + ".tmp", DATA);
}
let dirty = false, timer = null, writing = null, stopping = false;
function markDirty() {
  dirty = true;
  if (!timer && !writing && !stopping) timer = setTimeout(flush, 2000);
}
function flush() {
  timer = null;
  dirty = false;
  writing = (async () => {
    try {
      await writeSnapshot();
    } catch (e) { dirty = true; console.warn("save failed", e.message); }
  })().finally(() => {
    writing = null;
    if (dirty) markDirty();
  });
}
async function shutdown() {
  if (stopping) return;
  stopping = true;
  clearTimeout(timer);
  // 이전 스냅샷의 rename이 끝나야 종료 직전의 최신 상태를 덮어쓸 수 있다.
  await writing;
  if (dirty) {
    try {
      fs.writeFileSync(DATA + ".tmp", Buffer.concat([...snapshotParts()]));
      fs.renameSync(DATA + ".tmp", DATA);
    }
    catch (e) { console.warn("save failed on shutdown", e.message); process.exit(1); }
  }
  process.exit(0);
}
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, shutdown);
const store = {
  async get(k) { return readValue(k); },
  async put(k, v) { if (k.startsWith("s:")) setSave(k, v); else db[k] = v; markDirty(); },
  async list(p) {
    const rows = Object.entries(db).filter(([k, v]) => k.startsWith(p) && v != null);
    if ("s:".startsWith(p) || p.startsWith("s:")) for (const k of saveFields.keys()) if (k.startsWith(p)) {
      const v = readValue(k); if (v != null) rows.push([k, v]);
    }
    return rows;
  },
  async del(k) { if (k.startsWith("s:")) saveFields.delete(k); else delete db[k]; markDirty(); },
};
const world = new World(store, { testParkingRides, testParkingIdentity: testParkingRides ? parking.info : undefined, parkedOrigins: parking.parkedOrigins, log: console.log, adminKey: process.env.ADMIN_KEY || "", presidentKey: process.env.PRESIDENT_KEY || "" });
setInterval(() => { try { world.tick(); } catch (e) { console.warn(e); } }, 5000);

const serveStatic = staticHandler(STATIC, DATA);
const server = http.createServer((req, res) => {
  let u; try { u = new URL(req.url, "http://x"); } catch { res.writeHead(400); return res.end(); }
  if (u.pathname === "/health") { res.writeHead(200, { "content-type": "application/json", "access-control-allow-origin": "*" }); return res.end(JSON.stringify({ ok: true, v: 4, build: "postech-v4-node", parkingCatalog: parking.info, pstat: world.pstat, usage: world.usagePub(), online: world.onlineCount(), total: world.chars.size, channels: world.channels().length })); }
  if (u.pathname === "/channels") { res.writeHead(200, { "content-type": "application/json", "access-control-allow-origin": "*" }); return res.end(JSON.stringify({ ok: true, channels: world.channels() })); }
  const J = (status, o) => { res.writeHead(status, { "content-type": "application/json", "access-control-allow-origin": "*" }); res.end(JSON.stringify(o)); };
  if (u.pathname === "/suggest") {
    if (req.method === "OPTIONS") { res.writeHead(204, { "access-control-allow-origin": "*", "access-control-allow-methods": "POST, OPTIONS", "access-control-allow-headers": "content-type" }); return res.end(); }
    if (req.method !== "POST") return J(405, { ok: false, msg: "POST" });
    let b = ""; req.on("data", d => { b += d; if (b.length > 4000) req.destroy(); });
    req.on("end", async () => { let body = {}; try { body = JSON.parse(b); } catch (e) {} const r = await world.suggest(req.socket.remoteAddress || "?", body); J(r.status, r.body); });
    return;
  }
  if (u.pathname === "/rate") {
    if (req.method === "OPTIONS") { res.writeHead(204, { "access-control-allow-origin": "*", "access-control-allow-methods": "POST, OPTIONS", "access-control-allow-headers": "content-type" }); return res.end(); }
    if (req.method !== "POST") return J(405, { ok: false, msg: "POST" });
    let b = ""; req.on("data", d => { b += d; if (b.length > 500) req.destroy(); });
    req.on("end", async () => { let body = {}; try { body = JSON.parse(b); } catch (e) {} const r = await world.vote(req.socket.remoteAddress || "?", body); J(r.status, r.body); });
    return;
  }
  if (u.pathname === "/rates") { world.rates().then(r => J(200, r)); return; }
  if (u.pathname === "/suggestions") { world.suggestions(u.searchParams.get("since"), u.searchParams.get("n") || 500).then(r => J(200, r)); return; }
  if (u.pathname === "/admin") {
    if (req.method === "GET") { res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" }); return res.end(ADMIN_HTML); }
    let b = ""; req.on("data", d => { b += d; if (b.length > 1e5) req.destroy(); });
    req.on("end", async () => { let body = {}; try { body = JSON.parse(b); } catch (e) {} const r = await world.admin(req.headers["x-admin-key"], body); res.writeHead(r.status, { "content-type": "application/json", "cache-control": "no-store" }); res.end(JSON.stringify(r.body)); });
    return;
  }
  return serveStatic(req, res, u.pathname);
});
const wss = new WebSocketServer({ server, path: "/ws", maxPayload: 128 * 1024 });
wss.on("connection", ws => {
  const conn = { send: s => { if (ws.readyState === 1) ws.send(s); }, close: code => { try { ws.close(code || 1000); } catch (e) {} } };
  ws.alive = true; ws.on("pong", () => { ws.alive = true; });
  if (!world.open(conn)) return;
  ws.on("message", (d, bin) => {
    if (bin) return; const s = d.toString();
    if (s === "ping") return conn.send("pong");          // Cloudflare에서는 자동 응답이 맡는 부분(worker.js)
    world.message(conn, s).catch(e => console.warn(e));
  });
  ws.on("close", () => world.close(conn).catch(e => console.warn(e)));
  ws.on("error", () => {});
});
setInterval(() => world.maintain().catch(e => console.warn(e)), 600e3);
// 끊긴 연결 정리(30초마다 확인)
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; try { ws.ping(); } catch (e) {} } }, 30000);
world.init().then(() => {
  const ready = () => console.log(`postech world on :${server.address().port} (ws /ws)`);
  if (testParkingRides) server.listen(PORT, "127.0.0.1", ready);
  else server.listen(PORT, ready);
});
