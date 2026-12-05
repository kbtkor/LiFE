(function () {
  const ta = els.formattedOutput;
  const MARK = "Topics------";
  let currentTopics = "なし";

  // Textを「上の部分」と「Topicsの中身」に分ける(Topicsの見出しがなければ null)
  function splitText(v) {
    const m = /(^|\n)Topics------[ \t]*(\n|$)/.exec(String(v));
    if (!m) return null;
    return { top: v.slice(0, m.index), topics: v.slice(m.index + m[0].length) };
  }
  const clean = (s) => String(s == null ? "" : s).replace(/\s+$/, "");
  const orNashi = (s) => (String(s).trim() ? s : "なし");

  // ===== Text:末尾にTopicsを固定で付ける =====
  const _build = buildFormattedText;
  buildFormattedText = function (dateStr, state) {
    const t = state && typeof state.topics === "string" ? state.topics : currentTopics;
    return clean(_build(dateStr, state)) + "\n\n" + MARK + "\n" + orNashi(t);
  };

  // ===== 保存データにTopicsを含める(JSONバックアップにも入る) =====
  const _collect = collectCurrentDayState;
  collectCurrentDayState = function () {
    const s = _collect();
    s.topics = currentTopics;
    return s;
  };

  // ===== Text欄でTopicsを編集したとき =====
  // Topicsだけを編集した場合は、上の部分の自動更新を止めない
  let prevVal = "";
  let wasManual = false;
  ta.addEventListener("beforeinput", () => {
    prevVal = ta.value;
    wasManual = isTextManuallyEdited;
  });
  ta.addEventListener("input", () => {
    const cur = splitText(ta.value);
    if (!cur) return;
    currentTopics = clean(cur.topics);
    const prev = splitText(prevVal);
    if (prev && prev.top === cur.top) isTextManuallyEdited = wasManual;
  });

  // ===== 日付を開いたとき:その日のTopicsを復元 =====
  function appendIfMissing() {
    if (!splitText(ta.value)) {
      ta.value = clean(ta.value) + "\n\n" + MARK + "\n" + orNashi(currentTopics);
    }
  }
  const _load = loadDateIntoForm;
  loadDateIntoForm = function (dateStr, applyUrl) {
    const day = loadAllLogs()[dateStr] || {};
    currentTopics = typeof day.topics === "string" && day.topics.trim() ? day.topics : "なし";
    _load(dateStr, applyUrl);
    // 保存済みのTextにTopicsが無い日は、開いた画面の末尾に足す
    if (day.customText) appendIfMissing();
  };

  // 最初の表示
  const first = loadAllLogs()[currentDateStr] || {};
  currentTopics = typeof first.topics === "string" && first.topics.trim() ? first.topics : "なし";
  if (first.customText) appendIfMissing();
  else updatePreviewText();
})();
