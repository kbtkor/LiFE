(function () {
  // ---- スタイル ----
  const st = document.createElement("style");
  st.textContent = `
:root{--ic-activity:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M22 12h-4l-3 9L9 3l-3 9H2'/%3E%3C/svg%3E");}

/* 固定ヘッダー */
.header-bar{
  position:sticky;top:0;z-index:90;
  margin:calc(-38px - env(safe-area-inset-top, 0px)) -14px 10px;
  padding:calc(38px + env(safe-area-inset-top, 0px)) 14px 8px;
  background:var(--bg);
  border-bottom:1px solid var(--border);
}
.status-box{display:flex;flex-direction:column;align-items:flex-end;max-width:62%;text-align:right;line-height:1.3;}
.status-label{font-size:.68rem;color:var(--muted);}
.status-label::before{content:"";display:inline-block;width:1.1em;height:1.1em;margin-right:4px;vertical-align:-.2em;background-color:currentColor;-webkit-mask:var(--ic-activity) center/contain no-repeat;mask:var(--ic-activity) center/contain no-repeat;}

/* データページの見出しアイコン */
.card:has(#vitalsChart) > .section-title > span::before,
.card:has(#bodyChart) > .section-title > span::before,
.card:has(#activeChart) > .section-title > span::before{
 .title-sub{display:block;padding-left:calc(1.15em + 6px);}
  content:"";display:inline-block;width:1.15em;height:1.15em;margin-right:6px;vertical-align:-.2em;
  background-color:currentColor;-webkit-mask:var(--ic) center/contain no-repeat;mask:var(--ic) center/contain no-repeat;
}
.card:has(#vitalsChart) > .section-title > span{--ic:var(--ic-heart);}
.card:has(#bodyChart) > .section-title > span{--ic:var(--ic-user);}
.card:has(#activeChart) > .section-title > span{--ic:var(--ic-flame);}
`;
  document.head.appendChild(st);

  // ---- ヘッダー:Statusの見出しを足す ----
  const sync = document.getElementById("syncStatus");
  if (sync && sync.parentNode) {
    const box = document.createElement("div");
    box.className = "status-box";
    const label = document.createElement("span");
    label.className = "status-label";
    label.textContent = "Status";
    sync.parentNode.insertBefore(box, sync);
    box.append(label, sync);
  }
  // ---- データページの見出し:「過去14日グラフ」のあとで改行 ----
  document.querySelectorAll("#page-data .section-title > span").forEach((sp) => {
    if (sp.querySelector(".title-sub")) return;
    const t = sp.textContent;
    const i = t.indexOf("グラフ");
    if (i < 0) return;
    const head = t.slice(0, i + 3);
    const sub = t.slice(i + 3).trim();
    if (!sub) return;
    sp.textContent = head;
    const s = document.createElement("span");
    s.className = "title-sub";
    s.style.cssText = "display:block;padding-left:calc(1.15em + 6px);";
    s.textContent = sub.replace(/（/g, "(").replace(/）/g, ")");
    sp.appendChild(s);
  });

  // ---- グラフ:右軸の系列(カーディオ負荷)を棒グラフにする ----
  const FONT = "-apple-system, BlinkMacSystemFont, 'Hiragino Sans', sans-serif";

  drawLineChart = function (canvas, labels, seriesList) {
    if (canvas.id === "activeChart") {
      seriesList.forEach((s) => {
        if (s.axis === "right") s.bar = true;
      });
    }
    if (canvas.id === "bodyChart") {
      seriesList.forEach((s) => {
        if (String(s.label).indexOf("体脂肪率") === 0) s.axis = "right";
      });
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const w = canvas.clientWidth || Math.max(240, Math.min(600, window.innerWidth - 28) - 28);
    const h = canvas.clientHeight || 190;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);

    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.textBaseline = "alphabetic";

    // 凡例の配置(row を指定した系列は、その段に並べる)
    ctx.font = `12px ${FONT}`;
    const legendGap = seriesList.some((s) => s.row !== undefined) ? 10 : 14;
    const legend = [];
    let legendX = 42;
    let legendRow = 0;
    seriesList.forEach((s) => {
      const r = s.row || 0;
      if (r !== legendRow) {
        legendRow = r;
        legendX = 42;
      }
      const text = `${s.bar ? "■" : "●"} ${s.label}`;
      legend.push({ text, x: legendX, row: r, color: s.color });
      legendX += ctx.measureText(text).width + legendGap;
    });
    const legendRows = Math.max(0, ...legend.map((it) => it.row)) + 1;

    const hasRight = seriesList.some((s) => s.axis === "right");
    const pad = { top: 26 + (legendRows - 1) * 16, right: hasRight ? 42 : 16, bottom: 26, left: 42 };
    const plotW = w - pad.left - pad.right;
    const plotH = h - pad.top - pad.bottom;

    const leftSeries = seriesList.filter((s) => s.axis !== "right");
    const rightSeries = seriesList.filter((s) => s.axis === "right");

    function calcRange(list) {
      const vals = list.flatMap((s) => s.data.filter((v) => v !== null));
      if (!vals.length) return null;
      let min = Math.min(...vals);
      let max = Math.max(...vals);
      if (list.some((s) => s.bar)) {
        return { min: 0, max: (max > 0 ? max : 1) * 1.1 };
      }
      if (min === max) { min -= 1; max += 1; }
      const margin = (max - min) * 0.1;
      return { min: min - margin, max: max + margin };
    }

    const lr = calcRange(leftSeries);
    const rr = calcRange(rightSeries);

    if (!lr && !rr) {
      ctx.fillStyle = "#94a3b8";
      ctx.font = `14px ${FONT}`;
      ctx.textAlign = "center";
      ctx.fillText("データがありません", w / 2, h / 2);
      return;
    }

    const leftDecimals = leftSeries.some((s) => s.int) ? 0 : 1;
    const rightDecimals = rightSeries.some((s) => s.int) ? 0 : 1;

    // 横線と縦軸の数値
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 1;
    ctx.font = `12px ${FONT}`;
    for (let i = 0; i <= 4; i++) {
      const y = pad.top + (plotH * i) / 4;
      const yy = Math.round(y) + 0.5;
      ctx.beginPath();
      ctx.moveTo(pad.left, yy);
      ctx.lineTo(w - pad.right, yy);
      ctx.stroke();

      if (lr) {
        ctx.fillStyle = "#94a3b8";
        ctx.textAlign = "right";
        const lv = (lr.max - ((lr.max - lr.min) * i) / 4).toFixed(leftDecimals);
        ctx.fillText(lv, pad.left - 6, y + 4);
      }
      if (rr) {
        ctx.fillStyle = rightSeries[0].color;
        ctx.textAlign = "left";
        const rv = (rr.max - ((rr.max - rr.min) * i) / 4).toFixed(rightDecimals);
        ctx.fillText(rv, w - pad.right + 6, y + 4);
      }
    }

    // 横軸の日付
    ctx.fillStyle = "#94a3b8";
    ctx.textAlign = "center";
    ctx.font = `11px ${FONT}`;
    labels.forEach((lbl, idx) => {
      if (idx % 2 !== 0 && labels.length > 7) return;
      const x = pad.left + (plotW * idx) / Math.max(1, labels.length - 1);
      ctx.fillText(lbl, x, h - 8);
    });

    // 凡例
    ctx.textAlign = "left";
    ctx.font = `12px ${FONT}`;
    legend.forEach((it) => {
      ctx.fillStyle = it.color;
      ctx.fillText(it.text, it.x, 14 + it.row * 16);
    });

    // 棒グラフ(線より先に描く)
    seriesList.forEach((s) => {
      if (!s.bar) return;
      const range = s.axis === "right" ? rr : lr;
      if (!range) return;
      const bw = Math.max(4, Math.min(14, (plotW / Math.max(1, labels.length)) * 0.5));
      ctx.fillStyle = s.color;
      ctx.globalAlpha = 0.55;
      s.data.forEach((v, idx) => {
        if (v === null || v <= 0) return;
        const x = pad.left + (plotW * idx) / Math.max(1, labels.length - 1);
        const y = pad.top + plotH - ((v - range.min) / (range.max - range.min)) * plotH;
        ctx.fillRect(x - bw / 2, y, bw, pad.top + plotH - y);
      });
      ctx.globalAlpha = 1;
    });

    // 線と点
    seriesList.forEach((s) => {
      if (s.bar) return;
      const range = s.axis === "right" ? rr : lr;
      if (!range) return;
      const yOf = (v) => pad.top + plotH - ((v - range.min) / (range.max - range.min)) * plotH;

      ctx.strokeStyle = s.color;
      ctx.fillStyle = s.color;
      ctx.lineWidth = 2;
      ctx.lineJoin = "round";
      ctx.setLineDash(s.dash || []);
      ctx.beginPath();
      let started = false;
      s.data.forEach((v, idx) => {
        if (v === null) return;
        const x = pad.left + (plotW * idx) / Math.max(1, labels.length - 1);
        const y = yOf(v);
        if (!started) {
          ctx.moveTo(x, y);
          started = true;
        } else {
          ctx.lineTo(x, y);
        }
      });
      ctx.stroke();
      ctx.setLineDash([]);

      s.data.forEach((v, idx) => {
        if (v === null) return;
        const x = pad.left + (plotW * idx) / Math.max(1, labels.length - 1);
        const y = yOf(v);
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fill();
      });
    });
  };
    // ===== ① ヘッダー・フッターの位置 / ③④ 用のスタイル =====
  const st2 = document.createElement("style");
  st2.textContent = `
.header-bar{padding-top:calc(28px + env(safe-area-inset-top, 0px));}
.bottom-nav{padding-bottom:calc(env(safe-area-inset-bottom, 0px) * .5);}
body{padding-bottom:80px;min-height:calc(100vh + 2px);}
.rec-hide{display:none !important;}
.my-name{background:none;border:none;color:var(--accent);font-weight:700;font-size:.9rem;padding:2px 0;text-align:left;word-break:break-all;}
.my-detail{margin-top:4px;font-size:.84rem;word-break:break-all;}
`;
  document.head.appendChild(st2);

  // ===== ③ Body・Intake・Activeの「記録なし」で、タイトルとチェック以外を隠す =====
  function bindRecHide(id) {
    const chk = document.getElementById(id);
    if (!chk) return null;
    const card = chk.closest(".card");
    return () => {
      [...card.children].forEach((c) => {
        if (c.classList.contains("section-title")) return;
        c.classList.toggle("rec-hide", chk.checked);
      });
      card.querySelectorAll(".section-title .badge-note").forEach((n) => {
        n.classList.toggle("rec-hide", chk.checked);
      });
    };
  }
  const hideFns = ["bNoRecord", "iNoRecord", "aNoRecord"].map(bindRecHide).filter(Boolean);
  const applyRecHide = () => hideFns.forEach((f) => f());
  const _ubw = updateBlankWarnings;
  updateBlankWarnings = function () {
    _ubw();
    applyRecHide();
  };
  applyRecHide();

  // ===== ④ 登録済み活動内容リスト:略称のみ表示、タップで詳細 =====
  function compactMyList() {
    const list = loadMyList();
    [...els.myListItems.children].forEach((card, i) => {
      const item = list[i];
      const info = card.firstElementChild;
      if (!item || !info) return;
      info.innerHTML = "";
      info.style.flex = "1";
      info.style.minWidth = "0";

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "my-name";
      btn.textContent = item.shortName || item.fullName || "(無題)";

      const det = document.createElement("div");
      det.className = "my-detail rec-hide";

      const l1 = document.createElement("div");
      l1.textContent = item.fullName || "";
      l1.style.color = "var(--text)";

      const kind = [item.category, item.timeType].filter(Boolean).join(" / ");
      const l2 = document.createElement("div");
      if (kind) {
        l2.textContent = kind;
        l2.style.color = "var(--muted)";
      } else {
        l2.textContent = "区分未設定(編集で登録)";
        l2.style.color = "var(--danger)";
      }

      const l3 = document.createElement("div");
      l3.textContent = item.detail || "-";
      l3.style.color = "var(--muted)";

      det.append(l1, l2, l3);
      btn.addEventListener("click", () => det.classList.toggle("rec-hide"));
      info.append(btn, det);
    });
  }
  const _renderMy = renderMyList;
  renderMyList = function () {
    _renderMy();
    compactMyList();
  };
  compactMyList();
    // ===== ① メモの編集画面:内容欄を、フッターの上まで広げる =====
  function fitMemoEdit() {
    const ta = document.getElementById("memoEditBody");
    const edit = document.getElementById("memoEdit");
    const nav = document.querySelector(".bottom-nav");
    if (!ta || !edit || !nav || edit.classList.contains("hidden")) return;
    const deficit = nav.getBoundingClientRect().top - 10 - edit.getBoundingClientRect().bottom;
    ta.style.height = Math.max(120, ta.offsetHeight + deficit) + "px";
  }
  const memoEditBox = document.getElementById("memoEdit");
  if (memoEditBox) {
    new MutationObserver(() => requestAnimationFrame(fitMemoEdit)).observe(memoEditBox, {
      attributes: true,
      attributeFilter: ["class"]
    });
  }
  window.addEventListener("resize", () => requestAnimationFrame(fitMemoEdit));

  // ===== ② ホームのText欄:ヘッダーの下〜フッターの上いっぱいに広げる =====
  const TEXT_GAP = 30; // 数字を大きくすると、Text欄が低くなる
  function fitHomeText() {
    const ta = els.formattedOutput;
    const home = document.getElementById("page-home");
    const header = document.querySelector(".header-bar");
    const nav = document.querySelector(".bottom-nav");
    if (!ta || !home || !header || !nav || !home.classList.contains("active")) return;
    const card = ta.closest(".card");
    const avail = nav.getBoundingClientRect().top - header.getBoundingClientRect().bottom - TEXT_GAP;
    const delta = avail - card.getBoundingClientRect().height;
    ta.style.minHeight = "0";
    ta.style.height = Math.max(200, ta.offsetHeight + delta) + "px";
  }
  const _switchPage = switchPage;
  switchPage = function (name) {
    _switchPage(name);
    if (name === "home") requestAnimationFrame(fitHomeText);
  };
  window.addEventListener("resize", () => requestAnimationFrame(fitHomeText));
  window.addEventListener("orientationchange", () => setTimeout(fitHomeText, 300));
  setTimeout(fitHomeText, 300);
  // ===== ① Active:日タイプ(活動日・通常日・休養日) =====
  const DAY_TYPES = ["活動日", "通常日", "休養日"];
  const dayBox = document.createElement("div");
  dayBox.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;";
  DAY_TYPES.forEach((t) => {
    const lab = document.createElement("label");
    lab.className = "check-pill";
    lab.innerHTML = '<input type="radio" name="dayType" value="' + t + '" /> ' + t;
    dayBox.appendChild(lab);
  });
  const activeGrid = els.activeKcal.closest(".grid-2");
  activeGrid.parentNode.insertBefore(dayBox, activeGrid);

  function getDayType() {
    const r = dayBox.querySelector("input:checked");
    return r ? r.value : "通常日";
  }
  function setDayType(v) {
    const val = DAY_TYPES.indexOf(v) >= 0 ? v : "通常日";
    dayBox.querySelectorAll("input").forEach((i) => {
      i.checked = i.value === val;
      i.parentElement.classList.toggle("on", i.checked);
    });
  }
  setDayType("通常日");
  dayBox.addEventListener("change", () => {
    setDayType(getDayType());
    if (!isTextManuallyEdited) updatePreviewText();
  });

  // Activeの「記録なし」にチェックのときは、休養日として扱う
  const aNoBox = document.getElementById("aNoRecord");
  const effectiveDayType = () => (aNoBox && aNoBox.checked ? "休養日" : getDayType());

  // 保存データに日タイプを含める
  const _collect2 = collectCurrentDayState;
  collectCurrentDayState = function () {
    const s = _collect2();
    s.active.dayType = effectiveDayType();
    return s;
  };

  // Textの見出しに日タイプを付ける
  const _build2 = buildFormattedText;
  buildFormattedText = function (dateStr, state) {
    const dt = (state.active && state.active.dayType) || "通常日";
    return _build2(dateStr, state)
      .split("\n")
      .map((l) => (l.indexOf("■ Active") === 0 ? l + "---" + dt : l))
      .join("\n");
  };

  // 日付を開いたときに、保存した日タイプを復元
  const _load2 = loadDateIntoForm;
  loadDateIntoForm = function (dateStr, applyUrl) {
    _load2(dateStr, applyUrl === undefined ? false : applyUrl);
    const day = loadAllLogs()[dateStr] || {};
    setDayType(day.active && day.active.dayType);
    if (!day.customText) updatePreviewText();
  };
  updatePreviewText();

  // ===== ② ログ:日付の文字色と、見出し「日付」の位置 =====
  function colorLogDates() {
    const logs = loadAllLogs();
    const COLORS = { "活動日": "#38bdf8", "休養日": "#facc15" };
    els.fullLogTable.querySelectorAll("tbody tr").forEach((tr) => {
      const td = tr.firstElementChild;
      if (!td) return;
      const d = td.textContent.trim();
      const t = logs[d] && logs[d].active && logs[d].active.dayType;
      td.style.color = COLORS[t] || "";
    });
    const th = els.fullLogTable.querySelector("thead th");
    if (th) th.style.paddingLeft = "calc(8px + 3em)";
  }
  const _renderData2 = renderDataPage;
  renderDataPage = function () {
    _renderData2();
    colorLogDates();
  };

  // ===== ③ 配色をCode_PFC(ダーク)に合わせる =====
  const st3 = document.createElement("style");
  st3.textContent = `
:root{
  --bg:#121614;
  --card:#1b211e;
  --subcard:#121614;
  --text:#eef2ef;
  --muted:#93a09a;
  --border:#2b332f;
  --danger:#ff7b6b;
}
.bottom-nav{background:var(--bg);}
button{background:#2b332f;}
table.log-table th{background:var(--bg);}
.target-box{background:rgba(18,22,20,.75);}
`;
  document.head.appendChild(st3);

})();
