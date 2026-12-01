/* 거점 쟁탈전 퍼즐 (siege-puzzles.js) — globalThis.SiegePuzzles
   브라우저(일반 script)와 서버(server/siege-puzzles.js, 같은 내용을 import만 해서 globalThis에 붙임) 양쪽에서 그대로 돈다.
   import/export를 쓰지 않는다. 두 파일은 똑같아야 한다(tests/siegetest.mjs가 비교).
   - 같은 시드면 누구나 같은 문제. make(type, seed) → 문제, score(type, seed, ans) → 0~1000 (서버가 시드로 다시 계산해 검증).
   - 종류: seat(열람실 자리 배치, 최대 가치 독립 집합), route(셔틀 순회 최단 경로), stock(매점 재고 배낭),
           sudoku(6x6 스도쿠), lock(자물쇠 숫자 추리), quiz(관악 상식 연쇄 퀴즈) */
(function (root) {
  "use strict";
  if (root.SiegePuzzles) return;
  const rngOf = seed => { let a = (seed >>> 0) || 1; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const shuffle = (a, r) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const isInt = v => typeof v === "number" && Number.isInteger(v);
  const intArr = (a, n, lo, hi) => Array.isArray(a) && a.length <= n && a.every(v => isInt(v) && v >= lo && v <= hi);

  /* ── seat: 7x7 열람실, 기둥(#)과 창가(값 2). 앉힌 자리끼리 가로, 세로, 대각선으로 붙으면 안 된다. 가치 합 최대 ── */
  const SW = 7;
  function seatMake(seed) {
    const r = rngOf(seed), cells = [];
    for (let i = 0; i < SW * SW; i++) { const x = i % SW, y = (i / SW) | 0; let v = (x === 0 || x === SW - 1) ? 2 : 1; if (r() < 0.12) v = 3; if (r() < 0.16) v = 0; cells.push(v); }
    return { w: SW, h: SW, cells };   // 0 = 기둥, 1 보통, 2 창가, 3 콘센트 자리
  }
  function seatBest(p) {   // 줄마다 비트마스크 DP
    const W = p.w, masks = []; for (let m = 0; m < (1 << W); m++) if (!(m & (m << 1))) masks.push(m);
    let dp = new Map([[0, 0]]);
    for (let y = 0; y < p.h; y++) {
      const nd = new Map();
      for (const m of masks) {
        let v = 0, ok = true; for (let x = 0; x < W; x++) if (m >> x & 1) { const c = p.cells[y * W + x]; if (!c) { ok = false; break; } v += c; }
        if (!ok) continue;
        let best = -1; for (const [pm, pv] of dp) if (!(pm & m) && !(pm & (m << 1)) && !(pm & (m >> 1)) && pv > best) best = pv;
        if (best >= 0) nd.set(m, best + v);
      }
      dp = nd;
    }
    let b = 0; for (const v of dp.values()) b = Math.max(b, v); return b;
  }
  function seatScore(seed, ans) {
    const p = seatMake(seed); if (!intArr(ans, 49, 0, 48)) return 0; const set = new Set(ans); if (set.size !== ans.length) return 0;
    let v = 0; for (const i of set) { if (!p.cells[i]) return 0; const x = i % SW, y = (i / SW) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= SW || ny >= SW) continue; if (set.has(ny * SW + nx)) return 0; }
      v += p.cells[i]; }
    const b = seatBest(p); return b ? Math.min(1000, Math.round(1000 * v / b)) : 0;
  }

  /* ── route: 정류장 9곳(0번이 출발, 돌아옴). 순서 [1..8]의 순열. 길이가 짧을수록 ── */
  const RN = 9;
  function routeMake(seed) { const r = rngOf(seed), pts = []; for (let i = 0; i < RN; i++) pts.push([Math.round(5 + r() * 90), Math.round(5 + r() * 90)]); return { pts }; }
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  function routeLen(p, order) { let L = 0, cur = 0; for (const i of order) { L += dist(p.pts[cur], p.pts[i]); cur = i; } return L + dist(p.pts[cur], p.pts[0]); }
  function routeBest(p) {   // Held-Karp
    const n = RN - 1, FULL = 1 << n, D = new Float64Array(FULL * n).fill(Infinity);
    for (let i = 0; i < n; i++) D[(1 << i) * n + i] = dist(p.pts[0], p.pts[i + 1]);
    for (let m = 1; m < FULL; m++) for (let i = 0; i < n; i++) { const v = D[m * n + i]; if (!(m >> i & 1) || v === Infinity) continue;
      for (let j = 0; j < n; j++) if (!(m >> j & 1)) { const nm = m | (1 << j), nv = v + dist(p.pts[i + 1], p.pts[j + 1]); if (nv < D[nm * n + j]) D[nm * n + j] = nv; } }
    let b = Infinity; for (let i = 0; i < n; i++) b = Math.min(b, D[(FULL - 1) * n + i] + dist(p.pts[i + 1], p.pts[0])); return b;
  }
  function routeScore(seed, ans) {
    if (!intArr(ans, RN - 1, 1, RN - 1) || ans.length !== RN - 1 || new Set(ans).size !== RN - 1) return 0;
    const p = routeMake(seed); const L = routeLen(p, ans), b = routeBest(p); return Math.min(1000, Math.round(1000 * b / L));
  }

  /* ── stock: 매점 진열대. 물건 12가지(부피, 인기), 칸 용량. 인기 합 최대 ── */
  const SN = 12;
  function stockMake(seed) { const r = rngOf(seed), items = []; let tot = 0; for (let i = 0; i < SN; i++) { const w = 2 + Math.floor(r() * 9), v = 3 + Math.floor(r() * 18) + Math.round(w * r() * 1.5); items.push([w, v]); tot += w; } return { items, cap: Math.round(tot * 0.42) }; }
  function stockBest(p) { const dp = new Array(p.cap + 1).fill(0); for (const [w, v] of p.items) for (let c = p.cap; c >= w; c--) dp[c] = Math.max(dp[c], dp[c - w] + v); return dp[p.cap]; }
  function stockScore(seed, ans) {
    if (!intArr(ans, SN, 0, SN - 1) || new Set(ans).size !== ans.length) return 0;
    const p = stockMake(seed); let w = 0, v = 0; for (const i of ans) { w += p.items[i][0]; v += p.items[i][1]; } if (w > p.cap) return 0;
    const b = stockBest(p); return b ? Math.min(1000, Math.round(1000 * v / b)) : 0;
  }

  /* ── sudoku: 6x6, 상자 2행 x 3열, 1~6. 주어진 칸은 그대로. 줄, 칸, 상자 18개 중 맞은 비율 ── */
  function sudokuMake(seed) {
    const r = rngOf(seed); const base = (y, x) => ((y % 2) * 3 + Math.floor(y / 2) + x) % 6;
    const digits = shuffle([1, 2, 3, 4, 5, 6], r);
    const bands = shuffle([0, 1, 2], r), stacks = shuffle([0, 1], r);
    const rows = []; for (const b of bands) for (const y of shuffle([0, 1], r)) rows.push(b * 2 + y);
    const cols = []; for (const s of stacks) for (const x of shuffle([0, 1, 2], r)) cols.push(s * 3 + x);
    const sol = []; for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) sol.push(digits[base(rows[y], cols[x])]);
    const idx = shuffle([...Array(36).keys()], r); const giv = new Array(36).fill(0); for (const i of idx.slice(0, 12)) giv[i] = sol[i];
    return { giv };
  }
  function sudokuScore(seed, ans) {
    if (!intArr(ans, 36, 1, 6) || ans.length !== 36) return 0;
    const p = sudokuMake(seed); for (let i = 0; i < 36; i++) if (p.giv[i] && p.giv[i] !== ans[i]) return 0;
    let ok = 0; const good = a => new Set(a).size === 6;
    for (let y = 0; y < 6; y++) ok += good(ans.slice(y * 6, y * 6 + 6));
    for (let x = 0; x < 6; x++) ok += good([0, 1, 2, 3, 4, 5].map(y => ans[y * 6 + x]));
    for (let by = 0; by < 3; by++) for (let bx = 0; bx < 2; bx++) { const a = []; for (let y = 0; y < 2; y++) for (let x = 0; x < 3; x++) a.push(ans[(by * 2 + y) * 6 + bx * 3 + x]); ok += good(a); }
    return ok === 18 ? 1000 : Math.round(600 * ok / 18);
  }

  /* ── lock: 서로 다른 숫자 4개. 단서(추측과 [자리까지 맞음, 숫자만 맞음])로 답이 하나가 될 때까지 ── */
  const fb = (g, s) => { let a = 0, b = 0; for (let i = 0; i < 4; i++) { if (g[i] === s[i]) a++; else if (s.includes(g[i])) b++; } return [a, b]; };
  let ALL = null; const all = () => { if (ALL) return ALL; ALL = []; for (let a = 0; a < 10; a++) for (let b = 0; b < 10; b++) for (let c = 0; c < 10; c++) for (let d = 0; d < 10; d++) { const q = [a, b, c, d]; if (new Set(q).size === 4) ALL.push(q); } return ALL; };
  function lockMake(seed) {
    const r = rngOf(seed); const s = shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], r).slice(0, 4);
    let cand = all().slice(); const clues = [];
    while (cand.length > 1 && clues.length < 14) {
      let g; let tries = 0;
      do { g = shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], r).slice(0, 4); tries++; } while (tries < 20 && g.join() === s.join());
      if (g.join() === s.join()) continue;
      const f = fb(g, s); const next = cand.filter(c => { const h = fb(g, c); return h[0] === f[0] && h[1] === f[1]; });
      if (next.length < cand.length || clues.length < 2) { clues.push([g, f]); cand = next; }
    }
    return { clues, n: cand.length, _s: s };
  }
  function lockScore(seed, ans) {
    if (!intArr(ans, 4, 0, 9) || ans.length !== 4 || new Set(ans).size !== 4) return 0;
    const p = lockMake(seed); const ok = p.clues.every(([g, f]) => { const h = fb(g, ans); return h[0] === f[0] && h[1] === f[1]; });
    if (ok) return 1000;   // 모든 단서와 맞으면 정답(단서가 답을 하나로 좁히지 못한 드문 경우도 공평하게)
    return p.clues.filter(([g, f]) => { const h = fb(g, ans); return h[0] === f[0] && h[1] === f[1]; }).length * 40;
  }

  /* ── quiz: 8문제 연쇄. 연속으로 맞히면 문제당 점수가 커진다(50, 100, 150 ...) ── */
  const QB = [
    ["관악캠퍼스로 옮겨 온 해는?", ["1975년", "1968년", "1982년", "1990년"], "Year SNU moved to Gwanak?", ["1975", "1968", "1982", "1990"]],/*i18n-skip*/
    ["서울대학교가 개교한 해는?", ["1946년", "1950년", "1924년", "1960년"], "Year SNU was founded?", ["1946", "1950", "1924", "1960"]],/*i18n-skip*/
    ["중앙도서관 신관의 이름은?", ["관정관", "규장각", "두레문예관", "신양관"], "Name of the Central Library's new wing?", ["Gwanjeong", "Kyujanggak", "Dure Hall", "Sinyang"]],/*i18n-skip*/
    ["규장각의 동 번호는?", ["103동", "63동", "301동", "151동"], "Kyujanggak's building number?", ["103", "63", "301", "151"]],/*i18n-skip*/
    ["학생회관의 동 번호는?", ["63동", "60동", "75동", "500동"], "Student Center's building number?", ["63", "60", "75", "500"]],/*i18n-skip*/
    ["행정관의 동 번호는?", ["60동", "63동", "1동", "220동"], "Administration Building's number?", ["60", "63", "1", "220"]],/*i18n-skip*/
    ["미술관 MoA의 동 번호는?", ["151동", "103동", "73동", "302동"], "MoA building number?", ["151", "103", "73", "302"]],/*i18n-skip*/
    ["인문대 앞 연못의 이름은?", ["자하연", "버들골", "풍산마당", "아크로"], "Pond in front of Humanities?", ["Jahayeon", "Beodeulgol", "Pungsan", "Acro"]],/*i18n-skip*/
    ["버들골에 있는 원형극장은?", ["풍산마당", "아크로폴리스", "자하연", "총장잔디"], "Amphitheater in Beodeulgol?", ["Pungsan Madang", "Acropolis", "Jahayeon", "President's Lawn"]],/*i18n-skip*/
    ["서울대의 상징 나무는?", ["느티나무", "소나무", "은행나무", "벚나무"], "SNU's symbol tree?", ["Zelkova", "Pine", "Ginkgo", "Cherry"]],/*i18n-skip*/
    ["관악산의 높이에 가장 가까운 것은?", ["632m", "836m", "412m", "1,050m"], "Closest to Gwanaksan's height?", ["632 m", "836 m", "412 m", "1,050 m"]],/*i18n-skip*/
    ["천원의 아침밥, 아침 학식 값은?", ["1,000원", "3,000원", "500원", "5,000원"], "Price of the 1,000-won breakfast?", ["1,000 won", "3,000 won", "500 won", "5,000 won"]],/*i18n-skip*/
    ["공대를 상징하는 두 고층 건물은?", ["301동, 302동", "500동, 501동", "63동, 64동", "200동, 203동"], "Two tall Engineering buildings?", ["301, 302", "500, 501", "63, 64", "200, 203"]],/*i18n-skip*/
    ["두레문예관의 동 번호는?", ["67동", "64동", "73동", "58동"], "Dure Hall's building number?", ["67", "64", "73", "58"]],/*i18n-skip*/
    ["IBK커뮤니케이션센터의 동 번호는?", ["64동", "67동", "61동", "83동"], "IBK Communication Center number?", ["64", "67", "61", "83"]],/*i18n-skip*/
    ["SK경영관의 동 번호는?", ["58동", "59동", "16동", "83동"], "SK Business Hall's number?", ["58", "59", "16", "83"]]];/*i18n-skip*/
  function quizMake(seed) {
    const r = rngOf(seed); const idx = shuffle([...QB.keys()], r).slice(0, 8);
    return { qs: idx.map(i => { const ord = shuffle([0, 1, 2, 3], r); return { i, ord, a: ord.indexOf(0) }; }) };
  }
  function quizScore(seed, ans) {
    if (!intArr(ans, 8, 0, 3) || ans.length !== 8) return 0;
    const p = quizMake(seed); let s = 0, streak = 0; p.qs.forEach((q, k) => { if (ans[k] === q.a) { streak++; s += 50 * streak; } else streak = 0; });
    return Math.round(1000 * s / 1800);
  }

  const TYPES = {
    seat: { make: seatMake, score: seatScore, min: 15e3, base: 920 },
    route: { make: routeMake, score: routeScore, min: 10e3, base: 960 },
    stock: { make: stockMake, score: stockScore, min: 10e3, base: 950 },
    sudoku: { make: sudokuMake, score: sudokuScore, min: 25e3, base: 1000, baseMs: 240e3 },
    lock: { make: lockMake, score: lockScore, min: 12e3, base: 1000, baseMs: 180e3 },
    quiz: { make: quizMake, score: quizScore, min: 16e3, base: 720 }};
  /* 거점 16곳: id, 종류, 혜택 종류 */
  const SITES = [
    ["gate", "lock", "money"], ["su", "stock", "meal"], ["lib", "seat", "study"], ["admin", "sudoku", "money"],
    ["jaha", "quiz", "stamina"], ["budle", "seat", "stamina"], ["field", "route", "stamina"], ["stop", "route", "shuttle"],
    ["dorm", "stock", "meal"], ["jahasik", "sudoku", "meal"], ["eng", "route", "meal"], ["kyu", "quiz", "study"],
    ["moa", "seat", "study"], ["dure", "lock", "money"], ["gym", "sudoku", "stamina"], ["third", "stock", "meal"]].map(([id, type, perk]) => ({ id, type, perk }));
  const KST = 9 * 3600e3, DAY = 864e5, ROUND_DAYS = 3;
  const dayNo = t => Math.floor((t + KST) / DAY);
  const roundNo = t => Math.floor(dayNo(t) / ROUND_DAYS);
  const roundEnd = rd => (rd + 1) * ROUND_DAYS * DAY - KST;
  const seedOf = (rd, id) => hash("siege:" + rd + ":" + id);
  /* 기록 비교: 점수 높을수록, 같으면 시간 짧을수록. 기준선 {s, ms} */
  const beats = (a, b) => !!a && (!b || a.s > b.s || (a.s === b.s && a.ms < b.ms));
  function baseline(type, defended) {
    const T = TYPES[type]; let s = T.base, ms = T.baseMs || 600e3;
    if (defended) { if (s < 1000) s = Math.min(1000, s + 25); else ms = Math.round(ms * 0.8); }
    return { s, ms };
  }
  function make(type, seed) { const T = TYPES[type]; if (!T) return null; const p = T.make(seed >>> 0); if (p && p._s) { const q = { ...p }; delete q._s; return q; } return p; }
  function score(type, seed, ans) { const T = TYPES[type]; if (!T) return 0; try { return T.score(seed >>> 0, ans); } catch (e) { return 0; } }
  root.SiegePuzzles = { TYPES, SITES, QB, make, score, seedOf, roundNo, roundEnd, dayNo, beats, baseline, ROUND_DAYS, hash, rngOf, _best: { seat: p => seatBest(p), route: p => routeBest(p), stock: p => stockBest(p) }, _lock: lockMake };
})(typeof globalThis !== "undefined" ? globalThis : this);
