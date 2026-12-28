(function () {
  const r4 = (x) => Math.round(x * 10000) / 10000;

  // ===== 睡眠時間:入力 ⇄ 時間の小数(sleep.js と同じ読み方) =====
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
  function fmtSleep(h) {
    const total = Math.round(h * 60);
    return Math.floor(total / 60) + "時間" + (total % 60) + "分";
  }

  // ===== Body目標値設定に「目標 睡眠時間」を追加 =====
  const box = document.createElement("div");
  box.className = "grid-2";
  box.style.marginTop = "8px";
  box.innerHTML =
    '<div><label for="targetSleep">目標 睡眠時間</label>' +
    '<input type="text" id="targetSleep" inputmode="decimal" autocomplete="off" placeholder="730 / 7.5" /></div>';
  els.bodyTargetEditor.appendChild(box);
  const tEl = document.getElementById("targetSleep");
  const sleepEl = document.getElementById("sleepHours");

  // 目標は、胴囲・体重と同じ履歴に入れる(その日以降に適用)
  function saveSleepTarget(val) {
    const hist = loadTargetHistory();
    let e = hist.find((h) => h.effectiveDate === currentDateStr);
    if (!e) {
      const b = getBaseTargetsForDate(currentDateStr);
      e = {
        effectiveDate: currentDateStr,
        waist: b.waist || "",
        weight: b.weight || "",
        p: b.p || "",
        f: b.f || "",
        c: b.c || "",
        kcal: b.kcal || "",
        ap: b.ap == null ? null : b.ap,
        af: b.af == null ? null : b.af,
        ac: b.ac == null ? null : b.ac,
        ak: b.ak == null ? null : b.ak
      };
      hist.push(e);
    }
    e.sleep = val;
    saveTargetHistory(hist);
    refreshTargetDisplayAndColors();
  }
  tEl.addEventListener("input", () => {
    const raw = tEl.value;
    if (raw.trim() === "") {
      saveSleepTarget("");
      return;
    }
    const h = parseSleep(raw);
    if (h === null) return;
    saveSleepTarget(String(r4(h)));
  });
  tEl.addEventListener("change", () => {
    const h = parseSleep(tEl.value);
    tEl.value = h !== null && h > 0 ? fmtSleep(h) : "";
  });
  function fill() {
    const h = toNum(getBaseTargetsForDate(currentDateStr).sleep);
    tEl.value = h !== null && h > 0 ? fmtSleep(h) : "";
  }

  // ===== 色分け:目標比 -15%以下は赤、+15%以上は青 =====
  function dev(val, target) {
    const v = toNum(val);
    const t = toNum(target);
    if (v === null || v <= 0 || t === null || t <= 0) return "gray";
    const d = (v - t) * 100;
    if (d <= -15 * t + 1e-9) return "red";
    if (d >= 15 * t - 1e-9) return "blue";
    return "gray";
  }

  function refresh() {
    const b = getBaseTargetsForDate(currentDateStr);
    const h = toNum(b.sleep);
    els.bodyTargetSummary.textContent =
      "適用中の目標（胴囲 / 体重 / 睡眠）: " + (b.waist || "-") + " cm / " +
      (b.weight || "-") + " kg / " + (h !== null && h > 0 ? fmtSleep(h) : "-");
    if (sleepEl) {
      const v = parseSleep(sleepEl.value);
      applyColorClass(sleepEl, dev(v, b.sleep));
    }
  }
  const _refresh = refreshTargetDisplayAndColors;
  refreshTargetDisplayAndColors = function () {
    _refresh();
    refresh();
  };
  if (sleepEl) {
    sleepEl.addEventListener("input", refresh);
    sleepEl.addEventListener("change", refresh);
  }

  const _load = loadDateIntoForm;
  loadDateIntoForm = function (dateStr, applyUrl) {
    _load(dateStr, applyUrl);
    fill();
    refresh();
  };

  // ===== ログ:睡眠の列も同じ色分け =====
  function colorSleepLog() {
    const table = els.fullLogTable;
    const hr = table && table.querySelector("thead tr");
    if (!hr) return;
    const idx = [...hr.children].findIndex((th) => th.textContent.trim() === "睡眠");
    if (idx < 0) return;
    const logs = loadAllLogs();
    table.querySelectorAll("tbody tr").forEach((tr) => {
      const first = tr.firstElementChild;
      if (!first || first.hasAttribute("colspan")) return;
      const td = tr.children[idx];
      if (!td) return;
      const d = first.textContent.trim();
      const s = logs[d] && logs[d].body && logs[d].body.sleep;
      td.classList.remove("text-blue", "text-red", "text-gray");
      td.classList.add("text-" + dev(parseFloat(s), getBaseTargetsForDate(d).sleep));
    });
    if (!document.getElementById("logSleepNote")) {
      const sec = document.getElementById("fullLogSection");
      const anchor =
        document.getElementById("logActiveNote") ||
        document.getElementById("logIntakeNote") ||
        (sec && sec.querySelector(".muted-note"));
      if (anchor) {
        const add = document.createElement("div");
        add.id = "logSleepNote";
        add.className = "muted-note";
        add.innerHTML =
          '睡眠：<span class="text-blue">青字 目標比+15%以上</span> / ' +
          '<span class="text-red">赤字 -15%以下</span>';
        anchor.insertAdjacentElement("afterend", add);
      }
    }
  }
  const _renderData = renderDataPage;
  renderDataPage = function () {
    _renderData();
    colorSleepLog();
  };

  fill();
  refresh();
})();
