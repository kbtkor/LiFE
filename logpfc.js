(function () {
  const NOTE_ID = "logIntakeNote";

  function splitPfc() {
    const table = els.fullLogTable;
    const hr = table && table.querySelector("thead tr");
    if (!hr) return;
    const heads = [...hr.children].map((th) => th.textContent.trim());
    const pIdx = heads.indexOf("PFC");
    if (pIdx < 0) return;
    const kIdx = heads.indexOf("kcal");
    const logs = loadAllLogs();

    // 見出し:PFC → P / F / C
    const pTh = hr.children[pIdx];
    ["P", "F", "C"].forEach((n) => {
      const th = pTh.cloneNode(false);
      th.textContent = n;
      hr.insertBefore(th, pTh);
    });
    hr.removeChild(pTh);

    // 各行:PFCの1マスを、P・F・Cの3マスに(目標比の色分け付き)
    table.querySelectorAll("tbody tr").forEach((tr) => {
      const first = tr.firstElementChild;
      if (!first || first.hasAttribute("colspan")) return;
      const d = first.textContent.trim();
      const inc = (logs[d] && logs[d].intake) || {};
      const tg = getEffectiveTargetsForDate(d);
      const pTd = tr.children[pIdx];
      const kTd = kIdx >= 0 ? tr.children[kIdx] : null;
      if (!pTd) return;

      ["p", "f", "c"].forEach((k) => {
        const td = pTd.cloneNode(false);
        td.textContent = inc[k] || "-";
        td.className = "text-" + getAbsDiffClass(inc[k], tg[k], 10, 25);
        tr.insertBefore(td, pTd);
      });
      tr.removeChild(pTd);

      if (kTd) {
        kTd.classList.remove("text-blue", "text-red", "text-gray");
        kTd.classList.add("text-" + getAbsDiffClass(inc.kcal, tg.kcal, 100, 250));
      }
    });

    // 「履歴データがありません」の行の幅を、列数に合わせる
    const n = hr.children.length;
    table.querySelectorAll("tbody td[colspan]").forEach((td) => {
      td.setAttribute("colspan", String(n));
    });

    // 凡例を1行足す
    if (!document.getElementById(NOTE_ID)) {
      const sec = document.getElementById("fullLogSection");
      const note = sec && sec.querySelector(".muted-note");
      if (note) {
        const add = document.createElement("div");
        add.id = NOTE_ID;
        add.className = "muted-note";
        add.innerHTML =
          'P・F・C：<span class="text-blue">青字 ±10g以内</span> / <span class="text-red">赤字 ±25g以上</span>　' +
          'kcal：<span class="text-blue">青字 ±100以内</span> / <span class="text-red">赤字 ±250以上</span>';
        note.insertAdjacentElement("afterend", add);
      }
    }
  }

  const _renderData = renderDataPage;
  renderDataPage = function () {
    _renderData();
    splitPfc();
  };
})();
