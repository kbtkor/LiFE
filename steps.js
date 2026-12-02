(function () {
  // ===== 歩数:入力欄(アクティブ消費・カーディオ負荷の横) =====
  const grid = els.activeKcal.parentElement.parentElement;
  grid.style.gridTemplateColumns = "repeat(3, 1fr)";
  grid.style.alignItems = "end";
  const box = document.createElement("div");
  box.innerHTML =
    '<label for="steps">歩数</label>' +
    '<input type="number" step="1" id="steps" inputmode="numeric" placeholder="0" />';
  grid.appendChild(box);
  const stepsEl = document.getElementById("steps");

  stepsEl.addEventListener("input", () => {
    updateBlankWarnings();
    if (!isTextManuallyEdited) updatePreviewText();
  });

  // ===== 赤枠:活動が1件以上あり、歩数が空のとき(記録なし中は警告なし) =====
  const _ubw = updateBlankWarnings;
  updateBlankWarnings = function () {
    _ubw();
    const aNo = document.getElementById("aNoRecord");
    const need = currentActivities.length > 0 && !(aNo && aNo.checked);
    stepsEl.classList.toggle("err-border", need && !hasPositiveValue(stepsEl.value));
  };

  // ===== 保存データに歩数を含める =====
  const _collect = collectCurrentDayState;
  collectCurrentDayState = function () {
    const s = _collect();
    s.active.steps = stepsEl.value.trim();
    return s;
  };

  // ===== Text:アクティブ消費の行に歩数を付ける =====
  const _build = buildFormattedText;
  buildFormattedText = function (dateStr, state) {
    const steps = (state.active && state.active.steps) || "0";
    return _build(dateStr, state)
      .split("\n")
      .map((l) => {
        if (l === "  アクティブ消費・カーディオ負荷: 記録なし") {
          return "  アクティブ消費・カーディオ負荷・歩数: 記録なし";
        }
        if (l.indexOf("  アクティブ消費:") === 0) {
          return l + " / 歩数:" + steps + "歩";
        }
        return l;
      })
      .join("\n");
  };

  // ===== URLの steps= を取り込む(カンマ付きも可) =====
  let urlSteps = null;
  const _applyUrl = applyUrlParams;
  applyUrlParams = function () {
    const raw = new URLSearchParams(window.location.search).get("steps");
    if (raw !== null) {
      const m = String(raw).replace(/[,\s]/g, "").match(/\d+(?:\.\d+)?/);
      urlSteps = m ? String(Math.round(Number(m[0]))) : null;
    }
    return _applyUrl();
  };

  // ===== 日付を開いたとき:保存済みの歩数を復元 =====
  const _load = loadDateIntoForm;
  loadDateIntoForm = function (dateStr, applyUrl) {
    urlSteps = null;
    _load(dateStr, applyUrl);
    const day = loadAllLogs()[dateStr] || {};
    const saved = (day.active && day.active.steps) || "";
    stepsEl.value = urlSteps !== null ? urlSteps : saved;
    updateBlankWarnings();
    if (!day.customText || urlSteps !== null) updatePreviewText();
  };

  const first = loadAllLogs()[currentDateStr] || {};
  stepsEl.value = (first.active && first.active.steps) || "";
  updateBlankWarnings();
  if (!first.customText) updatePreviewText();

  // ===== データページ:歩数グラフ(Activeグラフの下) =====
  const st = document.createElement("style");
  st.textContent = `
:root{--ic-steps:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M4 16v-2.38C4 11.5 2.97 10.5 3 8c.03-2.72 1.49-6 4.5-6C9.37 2 10 3.8 10 5.5c0 3.11-2 5.66-2 8.68V16a2 2 0 1 1-4 0Z'/%3E%3Cpath d='M20 20v-2.38c0-2.12 1.03-3.12 1-5.62-.03-2.72-1.49-6-4.5-6C14.63 6 14 7.8 14 9.5c0 3.11 2 5.66 2 8.68V20a2 2 0 1 0 4 0Z'/%3E%3Cpath d='M16 17h4'/%3E%3Cpath d='M4 13h4'/%3E%3C/svg%3E");}
.card:has(#stepsChart) > .section-title > span::before{
  content:"";display:inline-block;width:1.15em;height:1.15em;margin-right:6px;vertical-align:-.2em;
  background-color:currentColor;-webkit-mask:var(--ic-steps) center/contain no-repeat;mask:var(--ic-steps) center/contain no-repeat;
}
`;
  document.head.appendChild(st);

  const activeCanvas = document.getElementById("activeChart");
  const activeCard = activeCanvas && activeCanvas.closest(".card");
  const card = document.createElement("div");
  card.className = "card";
  card.innerHTML =
    '<div class="section-title"><span>Steps(歩数) - 過去14日グラフ' +
    '<span class="title-sub" style="display:block;padding-left:calc(1.15em + 6px);">(1日の歩数合計)</span></span></div>' +
    '<canvas id="stepsChart" class="chart" width="560" height="200"></canvas>';
  if (activeCard) activeCard.insertAdjacentElement("afterend", card);

  function renderStepsChart() {
    const canvas = document.getElementById("stepsChart");
    if (!canvas) return;
    const logs = loadAllLogs();
    const dates14 = [];
    for (let i = 13; i >= 0; i--) dates14.push(shiftDate(getTodayISO(), -i));
    const labels = dates14.map((d) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`);
    drawLineChart(canvas, labels, [
      {
        label: "歩数",
        color: "#34d399",
        int: true,
        bar: true,
        data: dates14.map((d) => toNum(logs[d] && logs[d].active && logs[d].active.steps))
      }
    ]);
  }

  // ===== ログ表:右端に「歩数」の列 =====
  function addStepsColumn() {
    const table = els.fullLogTable;
    if (!table) return;
    const logs = loadAllLogs();
    const hr = table.querySelector("thead tr");
    if (hr) {
      const th = document.createElement("th");
      th.textContent = "歩数";
      hr.appendChild(th);
    }
    table.querySelectorAll("tbody tr").forEach((tr) => {
      const firstTd = tr.firstElementChild;
      if (!firstTd) return;
      if (firstTd.hasAttribute("colspan")) {
        firstTd.setAttribute("colspan", "13");
        return;
      }
      const d = firstTd.textContent.trim();
      const s = logs[d] && logs[d].active && logs[d].active.steps;
      const td = document.createElement("td");
      td.textContent = s ? s : "-";
      tr.appendChild(td);
    });
  }

  const _renderData = renderDataPage;
  renderDataPage = function () {
    _renderData();
    renderStepsChart();
    addStepsColumn();
  };
})();
