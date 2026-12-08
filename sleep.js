(function () {
  const NONE = "計測なし";

  // 「計測なし」の入力判定(「なし」でも可)
  function isNoneText(raw) {
    const s = String(raw == null ? "" : raw).replace(/\s+/g, "");
    return s === "計測なし" || s === "計測無し" || s === "なし" || s === "無し";
  }

  // ===== 睡眠時間:時間の小数 ⇄ 「7時間44分」 =====
  function parseSleep(raw) {
    let s = String(raw == null ? "" : raw).trim();
    if (!s) return null;
    s = s
      .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
      .replace(/：/g, ":")
      .replace(/．/g, ".");
    let h = null;
    let m = s.match(/^(\d+)\s*(?:時間|時|h|:)\s*(\d{1,2})\s*(?:分|m|min)?$/i);
    if (m) {
      const mm = Number(m[2]);
      if (mm >= 60) return null;
      h = Number(m[1]) + mm / 60;
    } else if ((m = s.match(/^(\d+)\s*(?:時間|時|h)$/i))) {
      h = Number(m[1]);
    } else if ((m = s.match(/^(\d{1,2})(\d{2})$/))) {
      const mm = Number(m[2]);
      if (mm >= 60) return null;
      h = Number(m[1]) + mm / 60;
    } else if (/^\d+(?:\.\d+)?$/.test(s)) {
      h = Number(s);
    }
    return h !== null && isFinite(h) && h >= 0 && h <= 24 ? h : null;
  }

  // 0より大きい睡眠時間(時間の小数)。なければ null
  function realHours(x) {
    const n = parseSleep(x);
    return n !== null && n > 0 ? n : null;
  }

  function fmtSleep(h) {
    const total = Math.round(h * 60);
    return Math.floor(total / 60) + "時間" + (total % 60) + "分";
  }

  // ===== 入力欄(Bodyの体温の右) =====
  const grid = els.bodyTemp.parentElement.parentElement;
  grid.style.gridTemplateColumns = "repeat(3, 1fr)";
  grid.style.alignItems = "end";
  const box = document.createElement("div");
  box.innerHTML =
    '<label for="sleepHours">睡眠時間</label>' +
    '<input type="text" id="sleepHours" inputmode="decimal" autocomplete="off" placeholder="0" />';
  grid.appendChild(box);
  const sleepEl = document.getElementById("sleepHours");

  const curHours = () => parseSleep(sleepEl.value);

  function showSleep(stored) {
    if (stored === NONE) {
      sleepEl.value = NONE;
      return;
    }
    const n = parseFloat(stored);
    sleepEl.value = isFinite(n) && n > 0 ? fmtSleep(n) : "";
  }

  sleepEl.addEventListener("input", () => {
    updateBlankWarnings();
    if (!isTextManuallyEdited) updatePreviewText();
  });
  sleepEl.addEventListener("change", () => {
    if (isNoneText(sleepEl.value)) {
      sleepEl.value = NONE;
    } else {
      const h = curHours();
      if (h === 0) sleepEl.value = "";
      else if (h !== null) sleepEl.value = fmtSleep(h);
    }
    updateBlankWarnings();
    if (!isTextManuallyEdited) updatePreviewText();
  });

  // ===== 赤枠:Bodyの他の欄と同じ(記録なし中・計測なしは警告なし) =====
  const _ubw = updateBlankWarnings;
  updateBlankWarnings = function () {
    _ubw();
    const bNo = document.getElementById("bNoRecord");
    const h = curHours();
    const ok = (bNo && bNo.checked) || isNoneText(sleepEl.value) || (h !== null && h > 0);
    sleepEl.classList.toggle("err-border", !ok);
  };

  // ===== 保存データ(時間の小数、または「計測なし」) =====
  const _collect = collectCurrentDayState;
  collectCurrentDayState = function () {
    const s = _collect();
    const h = curHours();
    if (isNoneText(sleepEl.value)) s.body.sleep = NONE;
    else s.body.sleep = h === null || h === 0 ? "" : String(Math.round(h * 10000) / 10000);
    return s;
  };

  // ===== Text:Bodyの「基礎代謝」の行に睡眠を付ける =====
  const _build = buildFormattedText;
  buildFormattedText = function (dateStr, state) {
    const raw = state.body && state.body.sleep;
    const n = parseFloat(raw);
    const t = raw === NONE ? NONE : isFinite(n) && n > 0 ? fmtSleep(n) : "0時間";
    return _build(dateStr, state)
      .split("\n")
      .map((l) => (l.indexOf("  基礎代謝:") === 0 ? l + " / 睡眠:" + t : l))
      .join("\n");
  };

  // ===== URLの sleep= を取り込む(0や空は「計測なし」) =====
  let urlSleep = null;
  const _applyUrl = applyUrlParams;
  applyUrlParams = function () {
    const raw = new URLSearchParams(window.location.search).get("sleep");
    if (raw !== null) {
      const t = String(raw).replace(/,/g, ".").trim();
      if (t === "") {
        urlSleep = NONE;
      } else {
        const n = parseSleep(t);
        urlSleep = n === null ? null : n === 0 ? NONE : String(Math.round(n * 10000) / 10000);
      }
    }
    return _applyUrl();
  };

  // ===== 日付を開いたとき:保存済みの睡眠時間を復元 =====
  // 取り込みで0や空が届いても、すでに入っている睡眠時間は残す
  const _load = loadDateIntoForm;
  loadDateIntoForm = function (dateStr, applyUrl) {
    urlSleep = null;
    const sameDay = dateStr === currentDateStr;
    const before = sleepEl.value;
    _load(dateStr, applyUrl);
    const day = loadAllLogs()[dateStr] || {};
    const saved = (day.body && day.body.sleep) || "";
    let val = urlSleep !== null ? urlSleep : saved;
    if (urlSleep === NONE) {
      let keep = sameDay ? realHours(before) : null;
      if (keep === null) keep = realHours(saved);
      if (keep !== null) val = String(Math.round(keep * 10000) / 10000);
    }
    showSleep(val);
    updateBlankWarnings();
    if (!day.customText || urlSleep !== null) updatePreviewText();
  };

  const first = loadAllLogs()[currentDateStr] || {};
  showSleep((first.body && first.body.sleep) || "");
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
      th.style.paddingRight = "calc(8px + 2em)";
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
      const n = parseFloat(s);
      const td = document.createElement("td");
      td.textContent = s === NONE ? NONE : isFinite(n) && n > 0 ? fmtSleep(n) : "-";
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
