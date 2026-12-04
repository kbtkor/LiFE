(function () {
  // ===== 睡眠時間:入力欄(Bodyの体温の右) =====
  const grid = els.bodyTemp.parentElement.parentElement;
  grid.style.gridTemplateColumns = "repeat(3, 1fr)";
  grid.style.alignItems = "end";
  const box = document.createElement("div");
  box.innerHTML =
    '<label for="sleepHours">睡眠時間 (h)</label>' +
    '<input type="number" step="0.1" id="sleepHours" inputmode="decimal" placeholder="0" />';
  grid.appendChild(box);
  const sleepEl = document.getElementById("sleepHours");

  sleepEl.addEventListener("input", () => {
    updateBlankWarnings();
    if (!isTextManuallyEdited) updatePreviewText();
  });

  // ===== 赤枠:Bodyの他の欄と同じ(記録なし中は警告なし) =====
  const _ubw = updateBlankWarnings;
  updateBlankWarnings = function () {
    _ubw();
    const bNo = document.getElementById("bNoRecord");
    sleepEl.classList.toggle(
      "err-border",
      !((bNo && bNo.checked) || hasPositiveValue(sleepEl.value))
    );
  };

  // ===== 保存データに睡眠時間を含める =====
  const _collect = collectCurrentDayState;
  collectCurrentDayState = function () {
    const s = _collect();
    s.body.sleep = sleepEl.value.trim();
    return s;
  };

  // ===== Text:Bodyの「基礎代謝」の行に睡眠を付ける =====
  const _build = buildFormattedText;
  buildFormattedText = function (dateStr, state) {
    const sleep = (state.body && state.body.sleep) || "0";
    return _build(dateStr, state)
      .split("\n")
      .map((l) => (l.indexOf("  基礎代謝:") === 0 ? l + " / 睡眠:" + sleep + "時間" : l))
      .join("\n");
  };

  // ===== URLの sleep= を取り込む(小数第一位に丸める) =====
  let urlSleep = null;
  const _applyUrl = applyUrlParams;
  applyUrlParams = function () {
    const raw = new URLSearchParams(window.location.search).get("sleep");
    if (raw !== null) {
      const m = String(raw).replace(/[,\s]/g, "").match(/\d+(?:\.\d+)?/);
      urlSleep = m ? String(Math.round(Number(m[0]) * 10) / 10) : null;
    }
    return _applyUrl();
  };

  // ===== 日付を開いたとき:保存済みの睡眠時間を復元 =====
  const _load = loadDateIntoForm;
  loadDateIntoForm = function (dateStr, applyUrl) {
    urlSleep = null;
    _load(dateStr, applyUrl);
    const day = loadAllLogs()[dateStr] || {};
    const saved = (day.body && day.body.sleep) || "";
    sleepEl.value = urlSleep !== null ? urlSleep : saved;
    updateBlankWarnings();
    if (!day.customText || urlSleep !== null) updatePreviewText();
  };

  const first = loadAllLogs()[currentDateStr] || {};
  sleepEl.value = (first.body && first.body.sleep) || "";
  updateBlankWarnings();
  if (!first.customText) updatePreviewText();

  // ===== データページ:睡眠時間グラフ(歩数グラフの下) =====
  const st = document.createElement("style");
  st.textContent = `
:root{--ic-moon:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z'/%3E%3C/svg%3E");}
.card:has(#sleepChart) > .section-title > span::before{
  content:"";display:inline-block;width:1.15em;height:1.15em;margin-right:6px;vertical-align:-.2em;
  background-color:currentColor;-webkit-mask:var(--ic-moon) center/contain no-repeat;mask:var(--ic-moon) center/contain no-repeat;
}
`;
  document.head.appendChild(st);

  const stepsCanvas = document.getElementById("stepsChart");
  const activeCanvas = document.getElementById("activeChart");
  const prevCard = (stepsCanvas || activeCanvas) && (stepsCanvas || activeCanvas).closest(".card");
  const card = document.createElement("div");
  card.className = "card";
  card.innerHTML =
    '<div class="section-title"><span>Sleep(睡眠) - 過去14日グラフ' +
    '<span class="title-sub" style="display:block;padding-left:calc(1.15em + 6px);">(睡眠時間)</span></span></div>' +
    '<canvas id="sleepChart" class="chart" width="560" height="200"></canvas>';
  if (prevCard) prevCard.insertAdjacentElement("afterend", card);

  function renderSleepChart() {
    const canvas = document.getElementById("sleepChart");
    if (!canvas) return;
    const logs = loadAllLogs();
    const dates14 = [];
    for (let i = 13; i >= 0; i--) dates14.push(shiftDate(getTodayISO(), -i));
    const labels = dates14.map((d) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`);
    drawLineChart(canvas, labels, [
      {
        label: "睡眠時間(h)",
        color: "#818cf8",
        bar: true,
        data: dates14.map((d) => toNum(logs[d] && logs[d].body && logs[d].body.sleep))
      }
    ]);
  }

  // ===== ログ表:「歩数」の右に「睡眠」の列 =====
  function addSleepColumn() {
    const table = els.fullLogTable;
    if (!table) return;
    const logs = loadAllLogs();
    const hr = table.querySelector("thead tr");
    if (hr) {
      const th = document.createElement("th");
      th.textContent = "睡眠";
      hr.appendChild(th);
    }
    table.querySelectorAll("tbody tr").forEach((tr) => {
      const firstTd = tr.firstElementChild;
      if (!firstTd) return;
      if (firstTd.hasAttribute("colspan")) {
        firstTd.setAttribute("colspan", "14");
        return;
      }
      const d = firstTd.textContent.trim();
      const s = logs[d] && logs[d].body && logs[d].body.sleep;
      const td = document.createElement("td");
      td.textContent = s ? s : "-";
      tr.appendChild(td);
    });
  }

  const _renderData = renderDataPage;
  renderDataPage = function () {
    _renderData();
    renderSleepChart();
    addSleepColumn();
  };
})();
