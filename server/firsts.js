/* 캠퍼스 최초 달성 공지 (world.js가 쓴다). 순수 JS.
   - 클라이언트는 {t:"first"}만 보낸다(인자 없음). 서버가 이미 검사해 둔 랭킹 기록(rank.js의 r:<id>.a)과 캐릭터 레벨로
     아래 문턱을 넘었는지 직접 보고, 그 문턱을 처음 넘은 사람이면 모든 접속자에게 {t:"firstnews", k, v, n}을 보낸다.
   - 의심 기록(sus 3 이상), 총장(디버그)은 빼고, 문턱마다 한 사람만(저장 키 "fst" 하나, 새 키라 하위 호환). */
export const FIRSTS = [["lv", [20, 40, 60, 100]], ["abyss", [10, 25, 50, 100]], ["fame", [5, 20, 50]], ["dex", [30, 60]], ["legend", [30, 60, 100]], ["codex", [50, 100]], ["wkch", [30, 100]], ["cup", [5000, 20000]], ["duel", [50, 200]]];
export class Firsts {
  constructor(world) { this.w = world; this.got = null; }
  async load() { if (!this.got) this.got = (await this.w.store.get("fst")) || {}; return this.got; }
  async check(me, bcast) {
    const got = await this.load(); if (this.w.isDebug ? this.w.isDebug(me) : me.role === "president") return [];
    let rec = null; try { await this.w.ranks.init(); rec = this.w.ranks.recs.get(me.id); } catch (e) {}
    if (rec && (rec.sus || 0) >= 3) return [];
    const val = k => k === "lv" ? (me.lv || 0) : (rec && rec.a && typeof rec.a[k] === "number" ? rec.a[k] : 0);
    const out = [];
    for (const [k, vs] of FIRSTS) for (const v of vs) { const key = k + ":" + v; if (got[key] || val(k) < v) continue; got[key] = { n: me.name, at: Date.now() }; out.push({ k, v }); }
    if (out.length) { await this.w.store.put("fst", got); for (const o of out) try { bcast && bcast({ t: "firstnews", k: o.k, v: o.v, n: me.name }); } catch (e) {} }
    return out;
  }
  pub() { return this.got || {}; }
}
