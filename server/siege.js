/* 캠퍼스 거점 쟁탈전 서버 (world.js가 쓴다). 순수 JS.
   - 거점 16곳(siege-puzzles.js SITES). 3일 라운드(한국 시간)마다 거점마다 같은 시드 퍼즐 하나. 라운드 동안 최고 기록의 단과대가
     라운드가 끝나면 그 거점을 차지한다(기준선을 넘어야 하고, 지키는 단과대가 있으면 기준선이 조금 높다).
   - 메시지: {t:"sgq"} 현황, {t:"sgs", id, c} 공략 시작(거점마다 하루 3번, 서버가 시작 시각을 적는다),
             {t:"sgsub", id, ans} 답 제출 → 서버가 시드로 점수를 다시 계산, 걸린 시간은 서버 시계(너무 빠르면 거부).
     새 최고 기록은 모든 접속자에게 {t:"sgnews"}(전 채널 공지).
   - 라운드 정산(다음 메시지가 올 때): 소유 바꾸기, 연속 보유 held, 소유 단과대마다 거점 하나에 120점을 이번 주 단과대 대항전(cup:)에 더한다.
   - 저장 키(새것만): "sg:st" 현황, "sgc:<캐릭터 id>" 오늘 도전 수와 진행 중 시작 기록. 옛 서버, 옛 클라이언트와 호환(모르는 메시지는 지나감). */
import "./siege-puzzles.js";
import { COLS } from "./cup.js";
const SP = globalThis.SiegePuzzles;
export const SG_TRIES = 3, SG_TTL = 15 * 60e3, SG_CUP = 120;
const BY = Object.fromEntries(SP.SITES.map(s => [s.id, s]));
const now = () => Date.now();

export class Siege {
  constructor(world) { this.w = world; this.st = null; this.q = new Map(); }
  get store() { return this.w.store; }
  async state() {
    if (!this.st) this.st = (await this.store.get("sg:st")) || { rd: SP.roundNo(now()), sites: {}, best: {}, hist: [] };
    const rd = SP.roundNo(now());
    if (this.st.rd !== rd) await this.settle(rd);
    return this.st;
  }
  /* 지난 라운드 결과로 소유를 정하고 새 라운드를 연다 */
  async settle(rd) {
    const S = this.st, ch = [], gain = {};
    for (const s of SP.SITES) {
      const cur = S.sites[s.id] || { own: null, held: 0 };
      const b = S.best[s.id];
      const need = SP.baseline(s.type, !!cur.own);
      let own = cur.own;
      if (b && SP.beats(b, need) && b.c !== cur.own) own = b.c;
      const held = own ? (own === cur.own ? cur.held + 1 : 1) : 0;
      if (own !== cur.own) ch.push([s.id, cur.own, own, b ? b.n : ""]);
      S.sites[s.id] = { own, held, by: own !== cur.own && b ? b.n : (cur.by || "") };
      if (own) gain[own] = (gain[own] || 0) + SG_CUP;
    }
    S.hist.unshift({ rd: S.rd, ch }); S.hist = S.hist.slice(0, 8);
    S.prevBest = S.best; S.best = {}; S.rd = rd;
    await this.store.put("sg:st", S);
    try {   // 단과대 대항전에 거점 점수
      const cup = this.w.cup; if (cup && Object.keys(gain).length) { const D = await cup.week(); for (const [c, p] of Object.entries(gain)) { const x = D.col[c] || (D.col[c] = { p: 0, n: 0 }); x.p += p; } D.at = now(); await this.store.put("cup:" + D.wk, D); }
    } catch (e) {}
  }
  pub() {
    const S = this.st;
    return { t: "sg", rd: S.rd, ends: SP.roundEnd(S.rd), now: now(), sites: S.sites, best: S.best, hist: S.hist.slice(0, 3) };
  }
  async mineOf(id) {
    let m = this.q.get(id); if (!m) { m = (await this.store.get("sgc:" + id)) || {}; this.q.set(id, m); }
    const d = SP.dayNo(now()); if (m.d !== d) { m.d = d; m.n = {}; }
    if (!m.st) m.st = {};
    return m;
  }
  async query(me) { await this.state(); const m = await this.mineOf(me.id); return { ...this.pub(), mine: { n: m.n } }; }
  async start(me, a) {
    await this.state(); const s = BY[a.id]; if (!s) return { t: "sgs", ok: 0, err: "site" };
    const m = await this.mineOf(me.id);
    if ((m.n[s.id] || 0) >= SG_TRIES) return { t: "sgs", id: s.id, ok: 0, err: "tries" };
    let col = null; try { const cm = this.w.cup && await this.w.cup.mineOf(me.id); col = cm && cm.col; } catch (e) {}
    if (!col && typeof a.c === "string" && COLS.includes(a.c)) col = a.c;
    if (!col) return { t: "sgs", id: s.id, ok: 0, err: "col" };
    m.n[s.id] = (m.n[s.id] || 0) + 1;
    const seed = SP.seedOf(this.st.rd, s.id);
    m.st[s.id] = { at: now(), rd: this.st.rd, col };
    await this.store.put("sgc:" + me.id, m);
    return { t: "sgs", id: s.id, ok: 1, rd: this.st.rd, seed, type: s.type, left: SG_TRIES - m.n[s.id] };
  }
  async submit(me, a, bcast) {
    await this.state(); const s = BY[a.id]; if (!s) return { t: "sgr", ok: 0, err: "site" };
    const m = await this.mineOf(me.id); const st = m.st[s.id];
    if (!st || st.rd !== this.st.rd || now() - st.at > SG_TTL) { if (st) { delete m.st[s.id]; await this.store.put("sgc:" + me.id, m); } return { t: "sgr", id: s.id, ok: 0, err: "nostart" }; }
    delete m.st[s.id]; await this.store.put("sgc:" + me.id, m);
    const ms = now() - st.at; const T = SP.TYPES[s.type];
    if (ms < T.min) return { t: "sgr", id: s.id, ok: 0, err: "fast", ms };
    const sc = SP.score(s.type, SP.seedOf(this.st.rd, s.id), a.ans);
    const rec = { s: sc, ms, n: me.name, c: st.col };
    const debug = this.w.isDebug ? this.w.isDebug(me) : me.role === "president";
    let top = false;
    if (!debug && sc > 0 && SP.beats(rec, this.st.best[s.id])) {
      top = true; this.st.best[s.id] = rec; await this.store.put("sg:st", this.st);
      try { bcast && bcast({ t: "sgnews", id: s.id, n: me.name, c: st.col, s: sc, ms }); } catch (e) {}
    }
    return { t: "sgr", id: s.id, ok: 1, s: sc, ms, top, best: this.st.best[s.id] || null };
  }
  async drop(id) { this.q.delete(id); try { if (this.w.unstore) await this.w.unstore("sgc:" + id); } catch (e) {} }
}
