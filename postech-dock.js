/* postech-dock.js: 다른 학교 게임과 같은 갈래 줄(campus-dock.js, 원본 yj-yu/univ-rpg-template)을 POSTECH 판에 잇는다.
   POSTECH 줄(gwanak-hud-adapter.js)의 단추와 더보기 항목을 놀거리, 함께, 내 생활, 설정 갈래로 나눈다. 학교 색은 POSTECH 크림슨. */
(function () {
  "use strict";
  const $ = id => document.getElementById(id), click = id => $(id)?.click();
  window.SCHOOL = window.SCHOOL || { id: "postech", short: ["포스텍", "POSTECH"] };
  window.SCHOOL.colors = window.SCHOOL.colors || { main: "#c80150", accent: "#f0b33a" };
  window.SCHOOL.ui = Object.assign({ cats: { char: "me", life: "me", side: "me", multi: "together", help: "settings" } }, window.SCHOOL.ui || {});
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
    D.section("settings", "화면", (g, mk) => {
      if ($("settings-open")) g.append(mk("dk-postech-settings", "⚙️", "설정", () => click("settings-open")));
      g.append(mk("dk-layout", "✥", "UI 배치 편집", () => window.Panels?.edit(true)));
      g.append(mk("dk-layout-reset", "↺", "UI 배치 처음대로", () => window.Panels?.resetAll()));
    });
  };
  wait();
})();
