(function () {
  const KEY = "code_life_ihb_draft_v1";
  const SLOTS = ["m", "n"];
  const pill = { m: els.mIhbPill, n: els.nIhbPill };
  const box = { m: els.mIhb, n: els.nIhb };
  const label = { m: els.mIhbText, n: els.nIhbText };
  const noRec = { m: els.mNoRecord, n: els.nNoRecord };
  // 0=チェックなし(赤枠) / 1=チェックあり・IHBなし(青枠) / 2=チェックあり・IHBあり(青枠)
  const state = { m: 0, n: 0 };

  const st = document.createElement("style");
  st.textContent =
    ".check-pill.ihb-red{border-color:#ef4444;background:rgba(239,68,68,.25);box-shadow:0 0 0 1px #ef4444;}";
  document.head.appendChild(st);

  // ===== 保存前の選択を、下書きとして覚える =====
  function readDrafts() {
    try {
      const o = JSON.parse(localStorage.getItem(KEY) || "{}");
      return o && typeof o === "object" && !Array.isArray(o) ? o : {};
    } catch {
      return {};
    }
  }
  function writeDrafts(o) {
    try {
      localStorage.setItem(KEY, JSON.stringify(o));
    } catch {}
  }

  // 保存済みの状態(保存済みで、チェックの記録がない過去の日は「チェックあり」扱い)
  function savedState(dateStr, k) {
    const day = loadAllLogs()[dateStr];
    const v = day && (k === "m" ? day.morning : day.night);
    if (!v) return 0;
    return v.ihb ? 2 : v.ihbChecked === false ? 0 : 1;
  }

  function pruneDrafts() {
    const d = readDrafts();
    const cutoff = shiftDate(getTodayISO(), -14);
    let changed = false;
    Object.keys(d).forEach((date) => {
      const x = d[date];
      const same = x && SLOTS.every((k) => x[k] === savedState(date, k));
      if (!x || same || date < cutoff) {
        delete d[date];
        changed = true;
      }
    });
    if (changed) writeDrafts(d);
    return d;
  }

  function stateFor(dateStr, k) {
    const dr = pruneDrafts()[dateStr];
    if (dr && [0, 1, 2].indexOf(dr[k]) >= 0) return dr[k];
    return savedState(dateStr, k);
  }

  // ===== 見た目 =====
  function paint(k) {
    const s = state[k];
    box[k].checked = s >= 1;
    label[k].textContent = s === 2 ? "あり" : "なし";
    pill[k].classList.toggle("on", s >= 1);
    pill[k].classList.toggle("ihb-red", s === 0 && !(noRec[k] && noRec[k].checked));
  }

  const _utp = updateTogglePills;
  updateTogglePills = function () {
    _utp();
    SLOTS.forEach(paint);
  };

  const _ubw = updateBlankWarnings;
  updateBlankWarnings = function () {
    _ubw();
    SLOTS.forEach(paint);
  };

  // ===== 押すたびに切り替え =====
  SLOTS.forEach((k) => {
    pill[k].addEventListener(
      "click",
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        state[k] = (state[k] + 1) % 3;
        const d = readDrafts();
        d[currentDateStr] = { m: state.m, n: state.n };
        writeDrafts(d);
        paint(k);
        if (!isTextManuallyEdited) updatePreviewText();
      },
      true
    );
  });

  // ===== 保存データ =====
  const _collect = collectCurrentDayState;
  collectCurrentDayState = function () {
    const s = _collect();
    s.morning.ihb = state.m === 2;
    s.morning.ihbChecked = state.m >= 1;
    s.night.ihb = state.n === 2;
    s.night.ihbChecked = state.n >= 1;
    return s;
  };

  // ===== 保存したら、その日の下書きを消す =====
  els.saveAndCopyBtn.addEventListener("click", () => {
    const d = readDrafts();
    if (d[currentDateStr] !== undefined) {
      delete d[currentDateStr];
      writeDrafts(d);
    }
  });

  // ===== 日付を開いたとき =====
  const _load = loadDateIntoForm;
  loadDateIntoForm = function (dateStr, applyUrl) {
    SLOTS.forEach((k) => {
      state[k] = stateFor(dateStr, k);
    });
    _load(dateStr, applyUrl);
    SLOTS.forEach(paint);
  };

  // ===== 起動時 =====
  SLOTS.forEach((k) => {
    state[k] = stateFor(currentDateStr, k);
  });
  SLOTS.forEach(paint);
  const first = loadAllLogs()[currentDateStr] || {};
  if (!first.customText) updatePreviewText();
})();
