/* 단과대 대항전, 동아리 리그, 월드 이벤트 기여 (world.js가 쓴다). 순수 JS, 실행 환경과 무관.
   - 클라이언트(cup.js)가 활동 점수를 조금씩 보낸다: {t:"cup", c:단과대, p:점수, k:[동아리 id...], ev:회차 번호}
     서버는 캐릭터마다 하루 상한(CUP_DAY)까지만 받고, 주(한국 시간 월요일 0시)마다 단과대, 동아리 합계를 쌓는다.
   - 조회: {t:"cupq"} → {t:"cup", wk, col:{단과대:[점수, 인원]}, club:[[id,점수,인원]...], ev:{id, col:{단과대:점수}}, prev:{...}, mine:{...}}
   - 한 주 동안 단과대는 처음 보낸 곳으로 고정(중간에 편 바꾸기 막기). 총장(디버그 역할)은 받기만 하고 더하지 않는다.
   - 저장소 키(새것만): "cup:<주>" 주간 합계, "cq:<캐릭터 id>" 캐릭터의 이번 주, 오늘 사용량. 기존 키는 건드리지 않는다.
   - 옛 서버는 이 메시지를 모른 채 지나가고(switch에 없음), 옛 클라이언트는 이 메시지를 보내지 않는다. 그래서 하위 호환. */

const KST = 9 * 3600e3, DAY = 864e5;
export const CUP_DAY = 400;            // 한 캐릭터가 하루에 보탤 수 있는 점수
export const CUP_MSG = 80;             // 한 번에 보낼 수 있는 점수
export const CUP_GAP = 20e3;           // 한 연결의 보고 간격(ms)
export const COLS = ["인문대학", "사회과학대학", "자연과학대학", "경영대학", "공과대학", "농업생명과학대학", "미술대학", "사범대학", "생활과학대학", "수의과대학", "약학대학", "음악대학", "학부대학", "첨단융합학부"];
export const weekNo = (t = Date.now()) => Math.floor((Math.floor((t + KST) / DAY) - 4) / 7);
export const dayNo = (t = Date.now()) => Math.floor((t + KST) / DAY);
export const slotNo = (t = Date.now()) => Math.floor((t + KST) / 1800e3);   // 월드 이벤트 회차(30분마다 하나)
const CLUB_RE = /^[a-z0-9_]{1,16}$/;
const fin = v => typeof v === "number" && Number.isFinite(v);
/* 팀 점수: 합계 / 루트(인원). 큰 단과대가 늘 이기지 않고, 작은 단과대도 한 사람 한 사람이 크게 보탠다 */
export const teamScore = (p, n) => Math.round((p || 0) / Math.sqrt(Math.max(1, n || 0)));

export class Cup {
  constructor(world) { this.w = world; this.doc = null; this.prev = null; this.q = new Map(); }
  get store() { return this.w.store; }
  async week() {
    const wk = weekNo();
    if (!this.doc || this.doc.wk !== wk) {
      const d = await this.store.get("cup:" + wk);
      this.doc = d && d.wk === wk ? d : { wk, col: {}, club: {}, ev: null, at: 0 };
      const p = await this.store.get("cup:" + (wk - 1));
      this.prev = p && p.wk === wk - 1 ? p : null;
    }
    return this.doc;
  }
  async mineOf(id) {
    let m = this.q.get(id);
    if (!m) { m = (await this.store.get("cq:" + id)) || {}; this.q.set(id, m); }
    const wk = weekNo(), d = dayNo();
    if (m.wk !== wk) { m.wk = wk; m.col = null; m.clubs = []; m.tot = 0; }
    if (m.d !== d) { m.d = d; m.used = 0; }
    return m;
  }
  pub() {
    const D = this.doc || { wk: weekNo(), col: {}, club: {} };
    const col = {}; for (const [k, v] of Object.entries(D.col || {})) col[k] = [v.p, v.n];
    const club = Object.entries(D.club || {}).map(([k, v]) => [k, v.p, v.n]).sort((a, b) => teamScore(b[1], b[2]) - teamScore(a[1], a[2])).slice(0, 40);
    const ev = D.ev && D.ev.id === slotNo() || (D.ev && D.ev.id === slotNo() - 1) ? D.ev : null;
    let prev = null;
    if (this.prev) {
      const pc = {}; for (const [k, v] of Object.entries(this.prev.col || {})) pc[k] = [v.p, v.n];
      const pcl = Object.entries(this.prev.club || {}).map(([k, v]) => [k, v.p, v.n]).sort((a, b) => teamScore(b[1], b[2]) - teamScore(a[1], a[2])).slice(0, 5);
      prev = { wk: this.prev.wk, col: pc, club: pcl };
    }
    return { t: "cup", wk: D.wk, col, club, ev, prev, cap: CUP_DAY, now: Date.now() };
  }
  async query(me) { await this.week(); const m = await this.mineOf(me.id); return { ...this.pub(), mine: { col: m.col, used: m.used, tot: m.tot, clubs: m.clubs } }; }
  /* 점수 보고. 돌려주는 값은 응답 메시지 */
  async add(me, a) {
    await this.week();
    const m = await this.mineOf(me.id);
    const D = this.doc;
    const want = typeof a.c === "string" && COLS.includes(a.c) ? a.c : null;
    if (!m.col && want) m.col = want;
    const col = m.col;
    let p = fin(a.p) ? Math.floor(Math.max(0, Math.min(CUP_MSG, a.p))) : 0;
    p = Math.min(p, Math.max(0, CUP_DAY - (m.used || 0)));
    if (this.w.isDebug ? this.w.isDebug(me) : me.role === "president") p = 0;
    if (!col) p = 0;
    if (p > 0) {
      const c = D.col[col] || (D.col[col] = { p: 0, n: 0 });
      if (!m.counted) m.counted = {};
      if (m.counted.wk !== D.wk) m.counted = { wk: D.wk };
      if (!m.counted.col) { c.n++; m.counted.col = 1; }
      c.p += p;
      const ks = Array.isArray(a.k) ? a.k.filter(k => typeof k === "string" && CLUB_RE.test(k)).slice(0, 3) : [];
      for (const k of ks) {
        if (Object.keys(D.club).length >= 300 && !D.club[k]) continue;   // 동아리 표가 한없이 커지지 않게
        const x = D.club[k] || (D.club[k] = { p: 0, n: 0 });
        if (!m.clubs.includes(k)) { if (m.clubs.length >= 3) continue; m.clubs.push(k); x.n++; }
        x.p += p;
      }
      if (fin(a.ev) && Math.abs(a.ev - slotNo()) <= 1) {
        const id = Math.floor(a.ev);
        if (!D.ev || D.ev.id < id) D.ev = { id, col: {} };
        if (D.ev.id === id) D.ev.col[col] = (D.ev.col[col] || 0) + p;
      }
      m.used = (m.used || 0) + p; m.tot = (m.tot || 0) + p; D.at = Date.now();
      await this.store.put("cup:" + D.wk, D);
      await this.store.put("cq:" + me.id, m);
    }
    return { ...this.pub(), got: p, mine: { col: m.col, used: m.used, tot: m.tot, clubs: m.clubs } };
  }
  async drop(id) { this.q.delete(id); try { if (this.w.unstore) await this.w.unstore("cq:" + id); else await this.store.put("cq:" + id, null); } catch (e) {} }
}
