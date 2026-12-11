(function () {
  const box = els.activityListContainer;
  const HOLD = 400; // 長押しの時間(ミリ秒)
  let pending = null;
  let drag = null;

  const st = document.createElement("style");
  st.textContent = `
#activityListContainer .activity-item{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;}
#activityListContainer .activity-item.drag-on{position:relative;z-index:5;box-shadow:0 6px 18px rgba(0,0,0,.5);border-color:var(--accent);}
`;
  document.head.appendChild(st);

  const items = () => [...box.children].filter((c) => c.classList.contains("activity-item"));

  function cancelPending() {
    if (pending) {
      clearTimeout(pending.timer);
      pending = null;
    }
  }

  // 長押しの開始(ボタンの上では始めない)
  box.addEventListener(
    "touchstart",
    (e) => {
      cancelPending();
      if (e.touches.length !== 1) return;
      if (e.target.closest("button")) return;
      const el = e.target.closest(".activity-item");
      if (!el || items().length < 2) return;
      const t = e.touches[0];
      pending = { x: t.clientX, y: t.clientY, el, timer: setTimeout(activate, HOLD) };
    },
    { passive: true }
  );

  // 長押しが成立:持ち上げる
  function activate() {
    if (!pending) return;
    const { el, y } = pending;
    pending = null;
    const list = items();
    const from = list.indexOf(el);
    if (from < 0) return;
    const rects = list.map((n) => n.getBoundingClientRect());
    drag = {
      el,
      list,
      from,
      to: from,
      y0: y,
      centers: rects.map((r) => r.top + r.height / 2),
      step: rects[from].height + 6
    };
    list.forEach((n) => {
      if (n !== el) n.style.transition = "transform .15s";
    });
    el.style.transition = "none";
    el.classList.add("drag-on");
  }

  // 動かす(動かしている間は、画面のスクロールとページのスワイプを止める)
  document.addEventListener(
    "touchmove",
    (e) => {
      const t = e.touches[0];
      if (pending) {
        if (Math.abs(t.clientX - pending.x) > 8 || Math.abs(t.clientY - pending.y) > 8) {
          cancelPending(); // 長押しの前に動いたら、普通のスクロール
        }
        return;
      }
      if (!drag) return;
      e.preventDefault();
      e.stopPropagation();
      const dy = t.clientY - drag.y0;
      drag.el.style.transform = `translateY(${dy}px) scale(1.02)`;
      const mid = drag.centers[drag.from] + dy;
      let to = 0;
      drag.centers.forEach((c, i) => {
        if (i !== drag.from && c < mid) to++;
      });
      drag.to = to;
      drag.list.forEach((n, i) => {
        if (i === drag.from) return;
        let sh = 0;
        if (drag.from < to && i > drag.from && i <= to) sh = -drag.step;
        if (drag.from > to && i >= to && i < drag.from) sh = drag.step;
        n.style.transform = sh ? `translateY(${sh}px)` : "";
      });
    },
    { capture: true, passive: false }
  );

  // 離す:順番を入れ替える
  function finish(e, cancel) {
    cancelPending();
    if (!drag) return;
    const d = drag;
    drag = null;
    d.list.forEach((n) => {
      n.style.transform = "";
      n.style.transition = "";
    });
    d.el.classList.remove("drag-on");
    if (e && e.cancelable) e.preventDefault();
    if (cancel || d.to === d.from) return;

    const [moved] = currentActivities.splice(d.from, 1);
    currentActivities.splice(d.to, 0, moved);
    if (editingActivityIndex !== null) {
      if (editingActivityIndex === d.from) editingActivityIndex = d.to;
      else if (d.from < d.to && editingActivityIndex > d.from && editingActivityIndex <= d.to) editingActivityIndex--;
      else if (d.from > d.to && editingActivityIndex >= d.to && editingActivityIndex < d.from) editingActivityIndex++;
    }
    renderActivities();
    if (!isTextManuallyEdited) updatePreviewText();
  }
  document.addEventListener("touchend", (e) => finish(e, false), { capture: true, passive: false });
  document.addEventListener("touchcancel", (e) => finish(e, true), { capture: true, passive: false });
})();
