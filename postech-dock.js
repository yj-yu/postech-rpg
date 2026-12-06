/* postech-dock.js: 다른 학교 게임과 같은 갈래 줄(campus-dock.js, 원본 yj-yu/univ-rpg-template)을 POSTECH 판에 잇는다.
   POSTECH 줄(gwanak-hud-adapter.js)의 단추와 더보기 항목을 놀거리, 함께, 내 생활, 설정 갈래로 나눈다. 학교 색은 POSTECH 크림슨. */
(function () {
  "use strict";
  const $ = id => document.getElementById(id), click = id => $(id)?.click();
  window.SCHOOL = window.SCHOOL || { id: "postech", short: ["포스텍", "POSTECH"] };
  window.SCHOOL.colors = window.SCHOOL.colors || { main: "#c80150", accent: "#f0b33a" };
  window.SCHOOL.ui = Object.assign({ cats: { char: "me", life: "me", side: "me", multi: "together", help: "settings" } }, window.SCHOOL.ui || {});
  // Gwanak ui-polish.js @ 3365589be279bdf36c92b5545a6fc77186d2ede6: imm / immBtn, adapted to the existing category dock.
  // POSTECH retains map attribution and interaction hints; no two-finger gesture (reserved for camera).
  function imm(on){if(on===undefined)on=!document.body.classList.contains("hx-imm");document.body.classList.toggle("hx-imm",on);const b=$("hx-immx");if(b){b.setAttribute("aria-pressed",String(on));if(on)b.focus({preventScroll:true});else $("hx-cat-settings")?.focus({preventScroll:true});}}
  function immBtn(){if($("hx-immx"))return;const b=document.createElement("button");b.type="button";b.id="hx-immx";b.textContent="⛶";b.title="몰입 모드 끄기";b.setAttribute("aria-label","몰입 모드 끄기");b.setAttribute("aria-pressed","false");b.onclick=()=>imm();document.body.appendChild(b);}
  immBtn();
  const wait = () => {
    const D = window.CampusDock; if (!D) return setTimeout(wait, 300);
    D.section("play", "캠퍼스 놀이", (g, mk) => {
      if ($("research-open")) g.append(mk("dk-research", "🔬", "연구실 미니게임", () => click("research-open")));
      if ($("view-mode")) g.append(mk("dk-view", "🎥", "시점 바꾸기", () => click("view-mode")));
    });
    D.section("together", "이야기", (g, mk) => {
      if ($("net-box")) g.append(mk("dk-chat", "💬", "채팅", () => { const c = $("net-box"); c.hidden = false; c.classList.add("chat-requested"); c.classList.remove("chat-fold"); window.Panels?.get("chat")?.open(); }));
      if ($("letter-open")) g.append(mk("dk-letter", "💌", "개발자 편지", () => click("letter-open")));
      g.append(mk("dk-idea", "💡", "건의함", () => window.open("https://github.com/yj-yu/postech-rpg/issues/new", "_blank", "noopener")));
    });
    // Gwanak ui-polish.js @ f1ef1c1279b69762f1bd2ad1b1f91867cdb7c111, renderMore: game-speed sp0 proxy.
    // The existing clock owns pause/resume, including the online authority guard.
    D.section("settings", "게임 속도", (g, mk) => {
      const src = $("sp0");
      if (!src) return;
      const b = mk("dk-clock-pause", "⏯", src.textContent, () => { click("sp0"); });
      b.disabled = src.disabled;
      b.setAttribute("aria-pressed", String(src.classList.contains("on")));
      g.append(b);
      // Gwanak ui-polish.js (blob 5fdcad3f271af8433ed9d387862632d08a063c41), renderMore:
      // spDn/spv/spUp proxies. Reopening this category refreshes the real speed label.
      for (const [id, icon, label] of [["spDn", "◀", "느리게"], ["spv", "⏱", $("spv")?.textContent || "×1"], ["spUp", "▶", "빠르게"]]) {
        const source = $(id);
        if (!source) continue;
        const button = mk("dk-clock-" + id, icon, label, () => click(id));
        button.disabled = source.disabled;
        g.append(button);
      }
      // Gwanak ui-polish.js (blob 5fdcad3f271af8433ed9d387862632d08a063c41), renderMore: spNote mirror.
      const sn=document.createElement("span");sn.className="note";sn.textContent=($("spNote")||{}).textContent||"";
      sn.id="dk-clock-note";sn.style.gridColumn="1 / -1";g.appendChild(sn);
    });
    D.section("settings", "화면", (g, mk) => {
      if ($("settings-open")) g.append(mk("dk-postech-settings", "⚙️", "설정", () => click("settings-open")));
      g.append(mk("dk-immersive", "⛶", "몰입 모드", () => imm(true)));
      g.append(mk("dk-layout", "✥", "UI 배치 편집", () => window.Panels?.edit(true)));
      // Gwanak ui-polish.js @ f1ef1c1279b69762f1bd2ad1b1f91867cdb7c111, renderMore: original Panels.lock() toggle.
      // The category dock closes after a click; reopening reads the actual persisted lock.
      if (window.Panels) {
        const locked = Panels.locked;
        const b = mk("dk-layout-lock", locked ? "🔒" : "🔓", locked ? "배치 잠금 풀기" : "배치 잠그기", () => { Panels.lock(); });
        b.setAttribute("aria-pressed", String(locked));
        g.append(b);
      }
      g.append(mk("dk-layout-reset", "↺", "UI 배치 처음대로", () => window.Panels?.resetAll()));
    });
    // Gwanak ui-polish.js @ f1ef1c1279b69762f1bd2ad1b1f91867cdb7c111, renderMore / 화면 패널.
    // Use its Panels.list()/get().open() contract inside the current category dock.
    // POSTECH chat has its own explicit open action in "함께"; keep a single chat entry.
    D.section("settings", "화면 패널", (g, mk) => {
      if (!window.Panels) return;
      for (const p of Panels.list()) {
        if (p.id === "chat" || (!p.canClose && !p.min) || (!p.closed && !p.min)) continue;
        const x = mk("dk-panel-open-" + p.id, p.icon || "▣", `${p.title}, ${p.closed ? "닫힘 → 열기" : "접힘 → 펼치기"}`, () => { Panels.get(p.id).open(); });
        g.append(x);
      }
    });
  };
  wait();
})();
