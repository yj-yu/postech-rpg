(() => {
  const toggle = document.getElementById("overview-toggle");
  const content = document.getElementById("overview-content");
  function expand(open) {
    content.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    toggle.textContent = open ? "상태판 접기" : "상태판 펼치기";
  }
  expand(!matchMedia("(max-width: 760px)").matches);
  toggle.addEventListener("click", () => expand(content.hidden));
  // Leave Space to the native button while it has focus.
  toggle.addEventListener("keydown", event => {
    if (event.code === "Space") event.stopPropagation();
  });
})();
