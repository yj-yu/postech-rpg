/* Cloudflare Worker + Durable Object. 캠퍼스 하나 = Durable Object 하나("campus").
   채널은 이 DO 안에서 나눈다(캐릭터 저장소를 함께 쓰기 위해).
   wss://<worker>/ws 로 접속, /health 상태, /channels 채널 목록, /admin 운영(ADMIN_KEY 시크릿 필요).
   POST /suggest 건의 넣기(로그인 없이, 본문은 JSON 글자), GET /suggestions?since=번호 건의 내려받기(공개 저장소 suggestions/ 폴더로 옮기는 용도).
   POST /rate {id, v:1|-1} 미니게임 좋아요, 싫어요(하루 한 표), GET /rates 놀이별 합계.
   건의 경로는 캐릭터를 읽지 않고(world.sugInit) 연결도 만들지 않으므로 휴면을 방해하지 않는다.

   비용을 줄이는 구조(Cloudflare WebSocket Hibernation):
   - 연결은 ctx.acceptWebSocket()으로 받는다. 아무도 말하지 않는 동안 이 객체는 메모리에서 내려가고(휴면)
     그동안은 사용 시간 요금이 붙지 않는다. 연결은 Cloudflare가 붙들고 있다가 메시지가 오면 다시 깨운다.
   - 깨어나면 constructor가 다시 돌기 때문에, 연결마다 꼭 필요한 상태(누구인지, 어디 서 있는지)는
     ws.serializeAttachment()에 남겨 두었다가 되살린다. 그 밖의 상태는 world.js가 저장소에 둔다.
   - setInterval은 휴면을 막으므로 쓰지 않는다. 공동 이벤트 시계는 10분 경계마다 알람으로 돈다.
     예외: 위치 묶음(world.js flushP)은 위치 메시지가 온 뒤 150ms 이하의 일회성 setTimeout 하나만 건다. 곧 끝나므로 휴면을 막지 않는다.
   - 위치는 채널마다 150ms 묶음으로 보낸다(v4 클라이언트는 "ps" 한 통, 옛 클라이언트는 "p" 여러 통).
   - 살아 있는지 확인하는 "ping"은 Cloudflare가 대신 "pong"으로 답한다(객체를 깨우지 않는다). */
import { DurableObject } from "cloudflare:workers";
import { World } from "./world.js";
import { parkingRelease } from "./parking-release.mjs";
import { validateParkingRelease } from "./parking-catalog.mjs";
import { ADMIN_HTML } from "./admin.js";

const parking = validateParkingRelease(parkingRelease);
const BUILD = "postech-v4-2026-12-01";   // /health 에 나온다: 배포가 됐는지 확인용
const STALE = 4 * 60e3;          // 새 클라이언트(v3)는 30초마다 ping. 이만큼 소식이 없으면 끊긴 것으로 본다
const GUEST_MAX = 30 * 60e3;     // 캐릭터 없이 붙어만 있는 옛 클라이언트 연결을 정리하는 시간

export class Campus extends DurableObject {
  constructor(ctx, env, testParkingRides = false) {
    super(ctx, env);
    // Only the separate local test entrypoint supplies this constructor flag.
    // The deployed Campus class never derives it from a request or environment variable.
    if (testParkingRides && !parking.info) throw new Error("Local Worker ride fixture requires a trusted parking catalog");
    const st = ctx.storage;
    this.world = new World({
      get: k => st.get(k),
      getMany: async keys => {
        const records = await st.get(keys);
        return keys.map(key => records.get(key)); // 저장소는 없는 키를 결과 Map에서 뺀다.
      },
      put: (k, v) => st.put(k, v),
      del: k => st.delete(k),
      list: async p => [...(await st.list({ prefix: p })).entries()],
    }, { testParkingRides, testParkingIdentity: testParkingRides ? parking.info : undefined, parkedOrigins: parking.parkedOrigins, log: console.log, adminKey: testParkingRides ? "" : env.ADMIN_KEY || "", presidentKey: testParkingRides ? "" : env.PRESIDENT_KEY || "" });
    this.conns = new Map();      // WebSocket -> conn
    this.alarmReady = null;
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
    for (const ws of ctx.getWebSockets()) this.adopt(ws, ws.deserializeAttachment() || {});   // 휴면에서 깨어남
  }
  ensureAlarm(afterFire = false) {
    // 한 객체에 알람은 하나다. 동시에 들어오는 접속도 조회와 등록을 공유한다.
    if (!this.alarmReady) {
      const storage = this.ctx.storage;
      const schedule = () => storage.setAlarm(this.world.nextTick());
      const ready = afterFire ? schedule() : storage.getAlarm().then(at => at === null ? schedule() : undefined);
      this.alarmReady = ready.catch(error => { this.alarmReady = null; throw error; });
    }
    return this.alarmReady;
  }
  adopt(ws, kept) {
    const conn = {
      o: (kept && kept.o) || Date.now(),
      send: s => { try { ws.send(s); } catch (e) {} },
      close: code => { try { ws.close(code || 1000); } catch (e) {} },
      keep: o => ws.serializeAttachment({ ...o, o: conn.o }),
    };
    this.conns.set(ws, conn);
    if (!this.world.open(conn, kept)) this.conns.delete(ws);
    return conn;
  }
  async fetch(req) {
    const u = new URL(req.url);
    // /health 는 캐릭터를 읽지 않는다(누가 자꾸 불러도 저장소 읽기 요금이 들지 않게). ?full 을 붙이면 전체 수까지.
    if (u.pathname === "/health") {
      if (u.searchParams.has("full")) await this.world.init(); else await this.world.initEv();
      return json({ ok: true, v: 4, build: BUILD, parkingCatalog: parking.info, pstat: this.world.pstat, usage: this.world.usagePub(), online: this.world.onlineCount(), conns: this.ctx.getWebSockets().length, channels: this.world.channels().length, total: this.world.chars.size || null });
    }
    if (u.pathname === "/channels") return json({ ok: true, channels: this.world.channels() });
    if (u.pathname === "/suggest") {
      if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-methods": "POST, OPTIONS", "access-control-allow-headers": "content-type", "access-control-max-age": "86400" } });
      if (req.method !== "POST") return json({ ok: false, msg: "POST" }, 405);
      let body = {}; try { const t = await req.text(); if (t.length < 4000) body = JSON.parse(t); } catch (e) {}
      const r = await this.world.suggest(req.headers.get("cf-connecting-ip") || "?", body);
      return json(r.body, r.status);
    }
    if (u.pathname === "/rate") {
      if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-methods": "POST, OPTIONS", "access-control-allow-headers": "content-type", "access-control-max-age": "86400" } });
      if (req.method !== "POST") return json({ ok: false, msg: "POST" }, 405);
      let body = {}; try { const t = await req.text(); if (t.length < 500) body = JSON.parse(t); } catch (e) {}
      const r = await this.world.vote(req.headers.get("cf-connecting-ip") || "?", body);
      return json(r.body, r.status);
    }
    if (u.pathname === "/rates") return json(await this.world.rates());
    if (u.pathname === "/suggestions") return json(await this.world.suggestions(u.searchParams.get("since"), u.searchParams.get("n") || 200));
    if (u.pathname === "/admin") {
      if (req.method === "GET") return new Response(ADMIN_HTML, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-frame-options": "DENY" } });
      if (req.method !== "POST") return new Response("method", { status: 405 });
      let body = {}; try { body = await req.json(); } catch (e) {}
      const r = await this.world.admin(req.headers.get("x-admin-key"), body);
      return json(r.body, r.status, true);
    }
    if (req.headers.get("Upgrade") !== "websocket") return new Response("expected websocket", { status: 426 });
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    const o = Date.now(); server.serializeAttachment({ o });
    this.adopt(server, null).o = o;
    await this.ensureAlarm();
    return new Response(null, { status: 101, webSocket: client });
  }
  conn(ws) { return this.conns.get(ws) || this.adopt(ws, ws.deserializeAttachment() || {}); }
  async webSocketMessage(ws, data) {
    if (typeof data !== "string" || data.length > 131072) return;
    try { await this.world.message(this.conn(ws), data); } catch (e) { console.warn("message", e && e.stack || e); }
  }
  async webSocketClose(ws, code, reason) {
    try { if (code >= 1000 && code < 5000 && ![1004, 1005, 1006, 1015].includes(code)) ws.close(code, reason); else ws.close(); } catch (e) {}
    await this.gone(ws);
  }
  async webSocketError(ws) { await this.gone(ws); }
  async gone(ws) {
    const conn = this.conns.get(ws); this.conns.delete(ws);
    if (conn) try { await this.world.close(conn); } catch (e) { console.warn("close", e && e.stack || e); }
  }
  /* 10분 경계마다: 공동 이벤트 시계를 돌리고, 소식 없는 연결을 정리한다. 접속자가 없으면 알람도 멈춘다. */
  async alarm() {
    this.alarmReady = null; // 발동한 알람은 소모된다. 처리 중 접속이 와도 다음 알람을 공유한다.
    try { await this.world.initEv(); this.world.tick(); } catch (e) { console.warn("tick", e && e.stack || e); }
    try { await this.world.maintain(); } catch (e) { console.warn("maintain", e && e.stack || e); }   // 하루 한 번: 오래 안 온 캐릭터 정리
    const now = Date.now();
    for (const ws of this.ctx.getWebSockets()) {
      const conn = this.conn(ws), st = conn.st; if (!st) continue;
      let dead = false;
      if (st.v >= 3) { const ts = this.ctx.getWebSocketAutoResponseTimestamp(ws); dead = now - Math.max(ts ? ts.getTime() : 0, conn.o) > STALE; }
      else if (!st.id) dead = now - conn.o > GUEST_MAX;
      if (dead) { conn.close(4002); await this.gone(ws); }
    }
    if (this.conns.size) await this.ensureAlarm(true);
  }
}
const json = (o, status = 200, priv) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...(priv ? {} : { "access-control-allow-origin": "*" }) } });

/* 게임 페이지가 아닌 다른 사이트가 이 서버를 끌어다 쓰지 못하게 한다(wrangler.toml의 ALLOWED_ORIGINS).
   Origin 머리말이 없는 요청(터미널 도구 등)은 통과시킨다. */
function originOk(origin, env) {
  const list = String((env && env.ALLOWED_ORIGINS) || "*").split(",").map(s => s.trim()).filter(Boolean);
  if (!origin || list.includes("*")) return true;
  return list.some(p => new RegExp("^" + p.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[^/]*") + "$").test(origin));
}

export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if ((u.pathname === "/ws" || ((u.pathname === "/suggest" || u.pathname === "/rate") && req.method === "POST")) && !originOk(req.headers.get("Origin"), env)) return new Response("이 주소에서는 접속할 수 없어요 (ALLOWED_ORIGINS).", { status: 403, headers: { "content-type": "text/plain; charset=utf-8" } });
    if (["/ws", "/health", "/channels", "/admin", "/suggest", "/suggestions", "/rate", "/rates"].includes(u.pathname)) return env.CAMPUS.get(env.CAMPUS.idFromName("postech-campus")).fetch(req);
    return new Response("POSTECH 월드 서버입니다. 게임은 GitHub Pages 주소에서 열어 주세요.", { headers: { "content-type": "text/plain; charset=utf-8" } });
  },
};
export const _test = { originOk };
