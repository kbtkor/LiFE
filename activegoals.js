(function () {
  const KEY = "code_life_active_targets_v1";
  const FIELDS = ["a", "c", "s", "ra", "rc", "rs", "ua", "uc", "us", "lo", "hi"];
  const SIGNED = { ua: 1, uc: 1, us: 1 };
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  const r1 = (x) => Math.round(x * 10) / 10;

  // ===== 目標履歴(開始日ごとに、全項目をまとめて保存) =====
  let hRaw = null;
  let hVal = [];
  function readHist() {
    let raw = null;
    try {
      raw = localStorage.getItem(KEY);
    } catch {}
    if (raw !== hRaw) {
      hRaw = raw;
      try {
        const a = JSON.parse(raw || "[]");
        hVal = Array.isArray(a)
          ? a.filter((e) => e && typeof e.effectiveDate === "string")
          : [];
      } catch {
        hVal = [];
      }
    }
    return hVal;
  }
  function writeHist(list) {
    list.sort((x, y) => x.effectiveDate.localeCompare(y.effectiveDate));
    try {
      localStorage.setItem(KEY, JSON.stringify(list));
    } catch {}
  }
  function base(d) {
    let m = {};
    readHist().forEach((e) => {
      if (e.effectiveDate <= d) m = { ...m, ...e };
    });
    return m;
  }

  // ===== その日の目標(活動日は増量、休養日は減量) =====
  function effective(d) {
    const t = base(d);
    const dt = window.dayTypeFor ? window.dayTypeFor(d) : "通常日";
    const pick = (b, dec, inc) => {
      const x = toNum(b);
      if (x === null || x === 0) return null;
      let r = x;
      if (dt === "活動日") {
        const i = toNum(inc);
        if (i !== null) r = x + i;
      } else if (dt === "休養日") {
        const m = toNum(dec);
        if (m !== null) r = x - m;
      }
      return Math.max(0, r1(r));
    };
    let lo = toNum(t.lo);
    let hi = toNum(t.hi);
    if (lo === null) lo = 80;
    if (hi === null) hi = 120;
    return {
      a: pick(t.a, t.ra, t.ua),
      c: pick(t.c, t.rc, t.uc),
      s: pick(t.s, t.rs, t.us),
      lo: lo,
      hi: hi,
      dt: dt
    };
  }

  // 達成度:基準以下は赤、基準以上は青、それ以外はグレー
  function ach(val, target, lo, hi) {
    const v = toNum(val);
    if (v === null || target === null || target <= 0) return "gray";
    const r = v * 100;
    if (r <= lo * target + 1e-9) return "red";
    if (r >= hi * target - 1e-9) return "blue";
    return "gray";
  }

  // ===== 画面:数値欄の下に、表示・開閉ボタン・設定欄 =====
  const grid = els.activeKcal.parentElement.parentElement;
  const stepsEl = document.getElementById("steps");

  const disp = document.createElement("div");
  disp.className = "intake-target-text";
    const disp2 = document.createElement("div");
  disp2.className = "intake-target-text";
  disp2.style.color = "var(--muted)";
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "mini-btn";
  btn.style.marginBottom = "6px";
  btn.textContent = "Active 目標値設定を開く";
  const editor = document.createElement("div");
  editor.className = "target-box hidden";
  editor.style.marginBottom = "10px";

  const SECTIONS = [
    {
      title: "Active目標設定",
      mode: "num",
      keys: [["a", "agA", "消費(kcal)"], ["c", "agC", "カーディオ負荷"], ["s", "agS", "歩数"]]
    },
    {
      title: "休養日減量設定(減らす量)",
      mode: "num",
      keys: [["ra", "agRA", "消費(kcal)"], ["rc", "agRC", "カーディオ負荷"], ["rs", "agRS", "歩数"]]
    },
    {
      title: "活動日増量設定(足す量・マイナス可)",
      mode: "signed",
      keys: [["ua", "agUA", "消費(kcal)"], ["uc", "agUC", "カーディオ負荷"], ["us", "agUS", "歩数"]]
    }
  ];
  const input = (id, mode, ph) =>
    '<input type="text" id="' + id + '" autocomplete="off" placeholder="' + ph + '"' +
    (mode === "num" ? ' inputmode="numeric"' : "") + " />";

  let html =
    '<div class="target-title">Active 目標値設定(<span id="agDate"></span>以降に適用)</div>';
  SECTIONS.forEach((sec) => {
    html += '<div class="sub-title" style="margin-top:8px;">' + sec.title + '</div><div class="grid-3">';
    sec.keys.forEach(([k, id, label]) => {
      html += '<div><label for="' + id + '">' + label + "</label>" + input(id, sec.mode, "なし") + "</div>";
    });
    html += "</div>";
  });
  html +=
    '<div class="sub-title" style="margin-top:8px;">色分け(目標達成度)</div><div class="grid-2">' +
    '<div><label for="agLo">赤字: ○%以下</label>' + input("agLo", "num", "80") + "</div>" +
    '<div><label for="agHi">青字: ○%以上</label>' + input("agHi", "num", "120") + "</div></div>";
  editor.innerHTML = html;

  grid.insertAdjacentElement("afterend", disp);
    disp.insertAdjacentElement("afterend", disp2);
  disp2.insertAdjacentElement("afterend", btn);
  btn.insertAdjacentElement("afterend", editor);

  const ID = {
    a: "agA", c: "agC", s: "agS",
    ra: "agRA", rc: "agRC", rs: "agRS",
    ua: "agUA", uc: "agUC", us: "agUS",
    lo: "agLo", hi: "agHi"
  };
  const inp = {};
  FIELDS.forEach((k) => (inp[k] = document.getElementById(ID[k])));
  const dateSpan = document.getElementById("agDate");

  btn.addEventListener("click", () => {
    const open = editor.classList.contains("hidden");
    editor.classList.toggle("hidden", !open);
    btn.textContent = open ? "Active 目標値設定を閉じる" : "Active 目標値設定を開く";
  });

  // ===== 入力と保存(入力のたびに自動保存) =====
  function parseNum(s, signed) {
    const v = String(s)
      .trim()
      .replace(/[−－ー‐–—]/g, "-")
      .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 65248))
      .replace(/．/g, ".");
    const re = signed ? /^-?\d+(\.\d+)?$/ : /^\d+(\.\d+)?$/;
    return re.test(v) ? Number(v) : null;
  }
  function saveField(key, val) {
    const hist = readHist().map((e) => ({ ...e }));
    let e = hist.find((h) => h.effectiveDate === currentDateStr);
    if (!e) {
      const b = base(currentDateStr);
      e = { effectiveDate: currentDateStr };
      FIELDS.forEach((k) => (e[k] = b[k] == null ? "" : String(b[k])));
      hist.push(e);
    }
    e[key] = val;
    writeHist(hist);
    refreshActive();
  }
  FIELDS.forEach((k) =>
    inp[k].addEventListener("input", () => {
      const raw = inp[k].value;
      if (raw.trim() === "") {
        saveField(k, "");
        return;
      }
      const v = parseNum(raw, !!SIGNED[k]);
      if (v === null) return;
      saveField(k, String(v));
    })
  );
  function fill() {
    const t = base(currentDateStr);
    FIELDS.forEach((k) => (inp[k].value = t[k] == null ? "" : String(t[k])));
    dateSpan.textContent = currentDateStr;
  }

  // ===== 表示と色分け =====
  const fmt = (v) => (v === null ? "-" : String(v));
  function refreshActive() {
    const t = effective(currentDateStr);
        disp.textContent =
      "適用中の目標値(" + t.dt + "): 消費 " + fmt(t.a) + "kcal / 負荷 " + fmt(t.c) +
      " / 歩数 " + fmt(t.s) + "歩";
    disp2.textContent = "赤字 " + t.lo + "%以下 / 青字 " + t.hi + "%以上";
    applyColorClass(els.activeKcal, ach(els.activeKcal.value, t.a, t.lo, t.hi));
    applyColorClass(els.cardioLoad, ach(els.cardioLoad.value, t.c, t.lo, t.hi));
    if (stepsEl) applyColorClass(stepsEl, ach(stepsEl.value, t.s, t.lo, t.hi));
  }
  const _refresh = refreshTargetDisplayAndColors;
  refreshTargetDisplayAndColors = function () {
    _refresh();
    refreshActive();
  };
  if (stepsEl) stepsEl.addEventListener("input", refreshActive);

  const _load = loadDateIntoForm;
  loadDateIntoForm = function (dateStr, applyUrl) {
    _load(dateStr, applyUrl);
    fill();
    refreshActive();
  };

  // ===== ログ:歩数の列も同じ色分け =====
  function colorStepsLog() {
    const table = els.fullLogTable;
    const hr = table && table.querySelector("thead tr");
    if (!hr) return;
    const idx = [...hr.children].findIndex((th) => th.textContent.trim() === "歩数");
    if (idx < 0) return;
    const logs = loadAllLogs();
    table.querySelectorAll("tbody tr").forEach((tr) => {
      const first = tr.firstElementChild;
      if (!first || first.hasAttribute("colspan")) return;
      const td = tr.children[idx];
      if (!td) return;
      const d = first.textContent.trim();
      const t = effective(d);
      const s = logs[d] && logs[d].active && logs[d].active.steps;
      td.classList.remove("text-blue", "text-red", "text-gray");
      td.classList.add("text-" + ach(s, t.s, t.lo, t.hi));
    });
    if (!document.getElementById("logActiveNote")) {
      const sec = document.getElementById("fullLogSection");
      const anchor =
        document.getElementById("logIntakeNote") || (sec && sec.querySelector(".muted-note"));
      if (anchor) {
        const add = document.createElement("div");
        add.id = "logActiveNote";
        add.className = "muted-note";
        add.innerHTML =
          '歩数：<span class="text-blue">青字 目標達成度が基準以上</span> / ' +
          '<span class="text-red">赤字 基準以下</span>(基準はActive目標値設定)';
        anchor.insertAdjacentElement("afterend", add);
      }
    }
  }
  const _renderData = renderDataPage;
  renderDataPage = function () {
    _renderData();
    colorStepsLog();
  };

  // ===== JSONバックアップ =====
  window.getActiveTargets = function () {
    return readHist().map((e) => ({ ...e }));
  };
  window.setActiveTargets = function (list) {
    const out = [];
    (Array.isArray(list) ? list : []).forEach((e) => {
      if (!e || !DATE_RE.test(String(e.effectiveDate))) return;
      const o = { effectiveDate: e.effectiveDate };
      FIELDS.forEach((k) => (o[k] = e[k] == null ? "" : String(e[k])));
      out.push(o);
    });
    if (!out.length) return;
    writeHist(out);
    fill();
    refreshActive();
  };
  els.importFileInput.addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || "{}"));
        if (parsed && Array.isArray(parsed.activeTargetHistory)) {
          window.setActiveTargets(parsed.activeTargetHistory);
        }
      } catch {}
    };
    reader.readAsText(file);
  });

  fill();
  refreshActive();
})();
