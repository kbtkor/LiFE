(function () {
  const KEY = "code_life_daytype_draft_v1";
  const VALID = ["活動日", "通常日", "休養日"];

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

  // 保存済みと同じ下書き、14日より古い下書きは消す
  function pruneDrafts() {
    const drafts = readDrafts();
    const logs = loadAllLogs();
    const cutoff = shiftDate(getTodayISO(), -14);
    let changed = false;
    Object.keys(drafts).forEach((d) => {
      const saved = logs[d] && logs[d].active && logs[d].active.dayType;
      if (saved === drafts[d] || d < cutoff || VALID.indexOf(drafts[d]) < 0) {
        delete drafts[d];
        changed = true;
      }
    });
    if (changed) writeDrafts(drafts);
    return drafts;
  }

  function setRadio(v) {
    document.querySelectorAll('input[name="dayType"]').forEach((i) => {
      i.checked = i.value === v;
      i.parentElement.classList.toggle("on", i.checked);
    });
  }

  // ===== 日タイプを選んだ時点で、下書きとして覚える =====
  document.addEventListener("change", (e) => {
    const t = e.target;
    if (!t || t.name !== "dayType") return;
    const drafts = readDrafts();
    drafts[currentDateStr] = t.value;
    writeDrafts(drafts);
  });

  // ===== 保存したら、その日の下書きを消す =====
  els.saveAndCopyBtn.addEventListener("click", () => {
    const drafts = readDrafts();
    if (drafts[currentDateStr] !== undefined) {
      delete drafts[currentDateStr];
      writeDrafts(drafts);
    }
  });

  // ===== 日付を開いたとき(取り込み・日付移動を含む):下書きを復元 =====
  const _load = loadDateIntoForm;
  loadDateIntoForm = function (dateStr, applyUrl) {
    _load(dateStr, applyUrl);
    const t = pruneDrafts()[dateStr];
    if (VALID.indexOf(t) >= 0) {
      setRadio(t);
      if (!isTextManuallyEdited) updatePreviewText();
    }
  };

  // ===== 起動時:保存済みの日タイプ、または下書きを復元 =====
  const draft = pruneDrafts()[currentDateStr];
  const day = loadAllLogs()[currentDateStr] || {};
  const saved = day.active && day.active.dayType;
  const t0 = VALID.indexOf(draft) >= 0 ? draft : saved;
  if (VALID.indexOf(t0) >= 0) {
    setRadio(t0);
    if (VALID.indexOf(draft) >= 0 || !day.customText) updatePreviewText();
  }
})();
