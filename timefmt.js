(function () {
  const norm = (s) =>
    String(s == null ? "" : s)
      .trim()
      .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
      .replace(/：/g, ":");

  // 数字だけの入力を整える。整えられないものは、そのまま返す
  function fmt(type, raw) {
    const s = norm(raw);
    if (!s) return raw;
    if (type === "回数") {
      return /^\d+$/.test(s) ? Number(s) + "回" : raw;
    }
    if (type === "時間") {
      let h;
      let m;
      let mt;
      if (/^\d{1,2}$/.test(s)) {
        h = 0;
        m = Number(s);
      } else if (/^\d{3,4}$/.test(s)) {
        h = Number(s.slice(0, -2));
        m = Number(s.slice(-2));
      } else if ((mt = s.match(/^(\d{1,2}):(\d{1,2})$/))) {
        h = Number(mt[1]);
        m = Number(mt[2]);
      } else {
        return raw;
      }
      return m < 60 ? h + "時間" + m + "分" : raw;
    }
    return raw;
  }

  function apply() {
    const v = els.actTimeVal.value;
    const f = fmt(els.actTimeType.value, v);
    if (f !== v) els.actTimeVal.value = f;
  }

  // 欄から指を離したとき、Time区分を変えたとき
  els.actTimeVal.addEventListener("change", apply);
  els.actTimeType.addEventListener("change", apply);

  // 「＋ 活動を追加」を押したとき(追加の処理より先に整える)
  document.addEventListener(
    "click",
    (e) => {
      if (e.target.closest && e.target.closest("#addActivityBtn")) apply();
    },
    true
  );
})();
