/* 랭킹, 리더보드 (world.js가 쓴다). 순수 JS, 실행 환경과 무관.
   - 클라이언트가 자기 기록을 묶어서 보낸다: {t:"score", s:{종류: 값, ...}} (바뀐 것만, 30초 넘게 간격을 두고).
   - 서버는 캐릭터마다 종류별 최고값만 저장한다: 키 "r:<캐릭터 id>" = {v:1, a:{종류:최고값}, wk:주 번호, b:{종류:주 시작 값}, wt:{종류:이번 주 최고 시간}, bk:{종류:남은 증가 한도}, bt:한도 계산 시각, at, sus}
     기존 키("c:", "s:", "ev:", "meta:", "sg:", "rate:")는 건드리지 않는다. 새 키 "r:"(캐릭터별), "lb:prev"(지난주 상위 3명)만 덧붙인다.
   - 순위 요청: {t:"rank", k:종류, s:"all"|"week"|"ch"|"dept"|"dweek"} → {t:"rank", k, s, top:[...50], me:{r,v,up}, n, wk, end(이번 주 끝 시각), aw}
     dept, dweek = 같은 학과(캐릭터 dept가 같은 사람)의 전체, 이번 주.
     all = 전체 최고 기록, week = 이번 주(한국 시간 월요일 0시 시작) 늘어난 양 또는 이번 주 최고 시간, ch = 지금 같은 채널에 접속한 사람들.
   - 부정 방지: 종류마다 값 범위, 하루에 늘 수 있는 양(은행처럼 채워진다), 시간 기록의 상식적 최소 시간. 넘치는 값은 한도까지만 받는다.
     레벨은 클라이언트 값이 아니라 서버가 이미 검사한 캐릭터 레벨(c.lv)을 쓴다.
   - 저장소 읽기: 순위나 점수 메시지가 처음 올 때 "r:"를 한 번만 훑는다(접속, 휴면 깨기에는 읽지 않는다). */

const KST = 9 * 3600e3, DAY = 864e5;
export const TOP_N = 50;
export const SCORE_GAP = 25e3;          // 한 캐릭터의 점수 보고 최소 간격(클라이언트는 30초 넘게 둔다)
const MAX_KINDS = 48;                   // 한 캐릭터가 가질 수 있는 기록 종류 수
// 숫자 종류(n): 많을수록 위. max = 상한, day = 하루에 늘 수 있는 양
// 시간 종류(t): 적을수록 위. min = 상식적 최소, max = 상한
export const KINDS = {
  lv: { t: "n", srv: 1 },                         // 서버가 아는 캐릭터 레벨
  fame: { t: "n", max: 100000, day: 40 },         // 명성 등급(rpg-peak)
  dex: { t: "n", max: 1000, day: 60 },            // 야생의 관악 도감에 실은 몬스터 수
  legend: { t: "n", max: 2000, day: 60 },         // 전설 퀘스트 완료 수
  clife: { t: "n", max: 1000, day: 80 },          // 캠퍼스 생활 인물 도감
  good: { t: "n", max: 500, day: 20 },            // 함께한 미담 수
  items: { t: "n", max: 5000, day: 200 },         // 모은 아이템, 재료 종류 수
  orbs: { t: "n", max: 2000, day: 300 },          // 빛알, 골프공
  cells: { t: "n", max: 100000, day: 3000 },      // 탐험 안개 걷어낸 칸
  wkch: { t: "n", max: 100000, day: 30 },         // 주간 도전 달성 누계
  gig: { t: "n", max: 1e11, day: 5e6 },           // 알바 누적 수입(원). 주간 탭은 이번 주 번 돈
  quiz: { t: "n", max: 100000, day: 120 },        // 관악 상식 퀴즈 맞힌 수
  shiny: { t: "n", max: 1000, day: 20 },          // 빛나는 변종 몬스터 수
  mats: { t: "n", max: 1000, day: 40 },           // 본 적 있는 재료 종류 수(items.js)
  badges: { t: "n", max: 2000, day: 60 },         // 업적 배지 수
  titles: { t: "n", max: 2000, day: 40 },         // 모은 칭호 수
  codex: { t: "n", max: 100, day: 10 },           // 관악 백과 완성도(%, rpg-endgame)
  abyss: { t: "n", max: 100000, day: 40 },        // 관악 심연 최고 층(rpg-endgame)
  hq: { t: "n", max: 100000, day: 10 },           // 고레벨 의뢰 완료 누계(rpg-endgame)
  wboss: { t: "n", max: 10000, day: 2 },          // 주간 보스 처치 누계(rpg-endgame)
  cup: { t: "n", max: 1e6, day: 400 },            // 단과대 대항전 개인 기여 누계(cup.js, 서버 cup 하루 상한과 같다)
  pass: { t: "n", max: 10000, day: 10 },          // 학기 패스 단계 누계(semester-pass.js)
  clubp: { t: "n", max: 1e6, day: 400 },          // 동아리 리그 기여 누계(club-league.js)
  duel: { t: "n", max: 10000, day: 30 },          // 도전장 승리 수(duel.js)
  wev: { t: "n", max: 1e6, day: 600 },            // 월드 이벤트 기여 누계(world-events.js)
};
// 미니게임 한 판 최고 기록(h: 높을수록, t: 낮을수록). 여기 없는 id는 서버가 받지 않는다(클라이언트의 이 기기 랭킹에만 남는다)
const H = max => ({ t: "h", max }), TT = (min, max) => ({ t: "t", min, max });
export const MG = {
  pack: H(1000), seat: H(500), hill: H(100000), poem: H(1000),                     // minigames.js, pack.js
  tray: H(100000), chat: H(100000), escape: H(100000), cat: H(100000),            // minigames2.js
  hoop: H(1000), pk: H(100), run400: TT(30, 600), books: H(100000),               // minigames3.js
  honest: H(100000), page8: H(100000), gpu: H(100000), fit: H(100000), coffee: H(100000), reviewer: H(100000),   // researchgames.js
  parking: H(72),                                                                 // 차 빼기 퍼즐: 별 합계
  gig_serve: H(1000), gig_shelf: H(1000), gig_tutor: H(100), gig_lab: H(1000), gig_busk: H(1000), gig_staff: H(1000), gig_deliv: H(100),   // 알바 미니게임(배달은 남은 시간 %)
  duel: TT(2, 3600),                                                              // 야생 몬스터 겨루기 최단 시간(초)
  // 다른 놀이가 Scores.report(PlayKit.score)로 보내는 것. 새 놀이는 여기에 한 줄(h: 높을수록, t: 낮을수록, 범위)
  fish_biggest: H(1000), fish_dex: H(200), fish_week_rank: TT(1, 100000), farm_harvest: H(100000), farm_orders: H(100000),
  rhythm_concert: H(1e7), sprint_100: TT(8, 600), relay_4x100: TT(30, 1200), tug_wins: H(100000), radio_rating: H(100),
  photo: H(1e6), treasure: H(1e6), sportsday: H(1e6), hunt: H(1e6),
  deer_jump: TT(15, 1800),                                                        // roe-jump.js 노루 점핑 타임 어택(초)
};
// 접두어로 허용하는 종류(곡마다 따로 오는 리듬 놀이 등): 한 판 점수, 높을수록
const MG_PRE = ["rhythm_"], MG_PRE_KIND = H(1e7);
const DEPT_GAMES = ["spell", "math", "physics", "titration", "micro", "bug", "stock", "beat", "circle", "rice", "stetho", "pill"];
for (const id of DEPT_GAMES) if (!MG[id]) MG[id] = H(100000);                     // deptgames.js 학과 놀이(클라이언트가 보내는 id만 쓰인다)
// 하위 종류가 있는 묶음: "race.hill" 처럼 쓴다. id는 영문 소문자, 숫자 12자 이내
export const FAMS = {
  race: { t: "t", min: 20, max: 3600, sub: { hill: 45, loop: 100, down: 25 } },    // 레이싱 코스 기록(초)
  exp: { t: "t", min: 8, max: 600 },              // 숨은 탐험 코스 기록(게임 분)
  raid: { t: "t", min: 3, max: 999 },             // 연쇄 보스 최소 턴
  dboss: { t: "t", min: 2, max: 999 },            // 고난도 지역 보스 최소 턴
  deep: { t: "n", max: 40, day: 12 },             // 고난도 지역 최고 층
  siege: { t: "h", max: 1000 },                   // 거점 쟁탈전 퍼즐 한 판 점수 "siege.<거점 id>"(siege.js)
};
export function kindOf(k) {
  if (typeof k !== "string" || k.length > 28) return null;
  if (KINDS[k]) return KINDS[k];
  const m = /^([a-z]{2,6})\.([a-z0-9_]{1,24})$/.exec(k); if (!m) return null;
  if (m[1] === "mg") return MG[m[2]] || (MG_PRE.some(p => m[2].startsWith(p)) ? MG_PRE_KIND : null);
  if (!FAMS[m[1]]) return null;
  const f = FAMS[m[1]]; return f.sub && f.sub[m[2]] != null ? { ...f, min: f.sub[m[2]] } : f;
}
export const weekNo = (t = Date.now()) => Math.floor((Math.floor((t + KST) / DAY) - 4) / 7);   // 1970-01-05(월)부터 센 주, 한국 시간 월요일 0시에 바뀐다
const fin = v => typeof v === "number" && Number.isFinite(v);

export class Ranks {
  constructor(world) { this.w = world; this.recs = new Map(); this.ready = null; this.cache = new Map(); this.last = new Map(); this.prev = null; }
  get store() { return this.w.store; }
  init() {
    if (!this.ready) this.ready = (async () => {
      for (const [k, v] of await this.store.list("r:")) if (v && v.a && typeof v.a === "object") this.recs.set(k.slice(2), v);
      this.prev = (await this.store.get("lb:prev")) || null;
      await this.rollWeek();
    })().catch(e => { this.ready = null; throw e; });
    return this.ready;
  }
  /* 새 주가 시작되면, 기록을 고치기 전에 지난주 상위 3명을 남긴다(주간 보상 안내용). 아직 지난주 값을 가진 기록만 본다. */
  async rollWeek() {
    const cur = weekNo();
    if (this.prev && this.prev.wk >= cur - 1) return;
    const kinds = new Set(); for (const r of this.recs.values()) if (r.wk === cur - 1) for (const k of Object.keys(r.a)) kinds.add(k);
    const top = {};
    for (const k of kinds) { const ids = this.sorted(k, "week", cur - 1).slice(0, 3).map(x => x[0]); if (ids.length) top[k] = ids; }
    this.prev = { wk: cur - 1, top };
    await this.store.put("lb:prev", this.prev);
  }
  ok(id) { const c = this.w.chars.get(id); return c && !c.banned && !this.w.isDebug(c) ? c : null; }
  /* 정렬된 [id, 값] 목록. 시간 종류는 오름차순 */
  sorted(k, s, wk = weekNo()) {
    const K = kindOf(k); if (!K) return [];
    const out = [];
    if (k === "lv" && s === "all") {
      for (const c of this.w.chars.values()) if (!c.banned && !this.w.isDebug(c)) out.push([c.id, c.lv || 1, c.xp || 0]);
      return out.sort((a, b) => b[1] - a[1] || b[2] - a[2]);
    }
    for (const [id, r] of this.recs) {
      if (!this.ok(id)) continue;
      let v;
      if (s === "week") { if (r.wk !== wk) continue; v = K.t !== "n" ? r.wt && r.wt[k] : (r.a[k] != null ? r.a[k] - ((r.b && r.b[k]) || 0) : null); if (K.t === "n" && !(v > 0)) continue; }
      else v = k === "lv" ? (this.w.chars.get(id).lv || 1) : r.a[k];
      if (fin(v)) out.push([id, v]);
    }
    return K.t === "t" ? out.sort((a, b) => a[1] - b[1]) : out.sort((a, b) => b[1] - a[1]);
  }
  list(k, s) {
    const key = k + "|" + s, t = Date.now(), c = this.cache.get(key);
    if (c && t - c.at < 30000 && c.wk === weekNo()) return c.v;          // 30초 동안 같은 정렬을 다시 쓴다
    if (this.cache.size > 200) this.cache.clear();
    const v = this.sorted(k, s); this.cache.set(key, { at: t, v, wk: weekNo() }); return v;
  }
  /* 점수 보고. 바뀐 게 있으면 기록 하나를 쓴다. 돌려주는 값: 받아들인 종류 수 */
  async score(me, s) {
    await this.init(); await this.rollWeek();
    if (!s || typeof s !== "object" || Array.isArray(s)) return 0;
    const t = Date.now(), lt = this.last.get(me.id) || 0;
    if (t - lt < SCORE_GAP) return -1;
    this.last.set(me.id, t); if (this.last.size > 6000) this.last.clear();
    const cur = weekNo();
    let r = this.recs.get(me.id);
    const fresh = !r;
    if (!r) r = { v: 1, a: {}, wk: cur, b: {}, wt: {}, bk: {}, bt: t, at: t, sus: 0 };
    let ch = fresh;
    if (r.wk !== cur) { r.wk = cur; r.b = { ...r.a }; r.wt = {}; ch = true; }      // 새 주: 지금 값이 이번 주의 출발점
    r.b = r.b || {}; r.wt = r.wt || {}; r.bk = r.bk || {};
    const dt = Math.max(0, t - (r.bt || t)); r.bt = t;
    const ageDays = Math.max(1, (t - (me.created || t)) / DAY + 1);
    // 레벨은 서버 값
    if (r.a.lv !== (me.lv || 1)) { if (r.a.lv == null) r.b.lv = me.lv || 1; r.a.lv = me.lv || 1; ch = true; }
    // 은행 채우기: 지난 보고 뒤로 흐른 시간만큼(종류마다 최대 하루치)
    for (const k of Object.keys(r.bk)) { const K = kindOf(k); if (K && K.day) r.bk[k] = Math.min(K.day, (+r.bk[k] || 0) + dt * K.day / DAY); else delete r.bk[k]; }
    let n = 0;
    for (const [k, raw] of Object.entries(s).slice(0, MAX_KINDS)) {
      const K = kindOf(k); if (!K || K.srv) continue;
      let v = Number(raw); if (!Number.isFinite(v)) continue;
      if (!(k in r.a) && Object.keys(r.a).length >= MAX_KINDS) continue;
      if (K.t === "t") {
        v = Math.round(v * 100) / 100;
        if (v < K.min || v > K.max) { if (v < K.min) { r.sus = (r.sus || 0) + 1; ch = true; } continue; }
        if (r.a[k] == null || v < r.a[k]) { r.a[k] = v; ch = true; n++; }
        if (r.wt[k] == null || v < r.wt[k]) { r.wt[k] = v; ch = true; }
        continue;
      }
      if (K.t === "h") {   // 미니게임 한 판 점수: 범위만 본다(누적이 아니라 늘어나는 속도는 상관없다)
        v = Math.round(v * 100) / 100;
        if (v < 0 || v > K.max) { if (v > K.max) { r.sus = (r.sus || 0) + 1; ch = true; } continue; }
        if (r.a[k] == null || v > r.a[k]) { r.a[k] = v; ch = true; n++; }
        if (r.wt[k] == null || v > r.wt[k]) { r.wt[k] = v; ch = true; }
        continue;
      }
      v = Math.floor(Math.min(v, K.max)); if (v < 0) continue;
      const p = r.a[k];
      if (p != null && v <= p) continue;                                          // 최고값만 남긴다
      if (p == null) {
        // 처음 보는 종류: 그동안 쌓은 기록으로 보고 캐릭터 나이 × 하루치까지 받는다. 이번 주 늘어난 양에는 넣지 않는다
        const cap = Math.floor(K.day * ageDays); if (v > cap) { r.sus = (r.sus || 0) + 1; v = cap; }
        r.a[k] = v; r.b[k] = v; r.bk[k] = K.day / 2; ch = true; n++; continue;
      }
      // 그다음부터는 하루에 늘 수 있는 양(은행)만큼만. 넘치는 만큼은 다음 보고 때 다시 받는다
      const bank = r.bk[k] ?? K.day, take = Math.min(v - p, Math.floor(bank));
      if (v - p > bank + K.day) { r.sus = (r.sus || 0) + 1; ch = true; }
      if (take <= 0) continue;
      r.a[k] = p + take; r.bk[k] = bank - take; ch = true; n++;
    }
    if (ch) { r.at = t; this.recs.set(me.id, r); this.cache.clear(); await this.store.put("r:" + me.id, r); }
    return n;
  }
  /* 순위표 한 장. viewer = 보는 사람 캐릭터(차단한 사람은 숨긴다), ch = 보는 사람 채널 */
  async rank(viewer, k, s, ch) {
    await this.init(); await this.rollWeek();
    const K = kindOf(k); if (!K) return null;
    s = ["week", "ch", "dept", "dweek"].includes(s) ? s : "all";
    let arr;
    if (s === "ch") {
      const on = new Set(); for (const [id, conn] of this.w.byId) if (conn.st.ch === ch) on.add(id);
      arr = this.list(k, "all").filter(x => on.has(x[0]));
    } else if (s === "dept" || s === "dweek") {   // 같은 단과대(학과 이름이 같은 사람), 전체 또는 이번 주
      const d = viewer && viewer.dept; const W = this.w.chars;
      arr = d ? this.list(k, s === "dept" ? "all" : "week").filter(x => { const c = W.get(x[0]); return c && c.dept === d; }) : [];
    } else arr = this.list(k, s);
    const blocks = new Set((viewer && viewer.blocks) || []);
    const top = [];
    for (let i = 0; i < arr.length && top.length < TOP_N; i++) {
      const [id, v] = arr[i]; if (blocks.has(id) && id !== (viewer && viewer.id)) continue;
      const c = this.w.chars.get(id); if (!c) continue;
      top.push({ r: i + 1, id, name: c.name, tag: this.w.tagOf(c), dup: this.w.nameCount(c.name) > 1, v, lv: c.lv || 1, title: c.title || "", roleName: c.roleName || "", on: this.w.online(id) ? 1 : 0 });
    }
    let me = null;
    if (viewer) { const i = arr.findIndex(x => x[0] === viewer.id); if (i >= 0) me = { r: i + 1, v: arr[i][1], up: i > 0 ? arr[i - 1][1] : null }; }   // up = 바로 위 사람 값(다음 순위까지)
    return { t: "rank", k, s, top, me, n: arr.length, wk: weekNo(), end: (weekNo() + 1) * 7 * DAY + 4 * DAY - KST, aw: this.awards(viewer && viewer.id) };
  }
  /* 지난주 상위 3위에 든 종류 */
  awards(id) {
    const p = this.prev; if (!id || !p || p.wk !== weekNo() - 1) return [];
    const out = []; for (const [k, ids] of Object.entries(p.top || {})) { const i = ids.indexOf(id); if (i >= 0) out.push({ k, r: i + 1 }); }
    return out;
  }
  async drop(id) { this.last.delete(id); if (this.recs.delete(id) || this.ready) { this.cache.clear(); if (this.store.del) await this.store.del("r:" + id); else await this.store.put("r:" + id, null); } }
}
