(function () {
  const TKEY = "code_life_ghkey";
  const IDKEY = "code_life_gistid";
  const DTFILE = "code_daytype_sync.json";
  const FILE = "code_goal_sync.json";
  const MAPKEY = "code_life_dtmap_v1";
  const VALID = ["活動日", "通常日", "休養日"];
  const KEYS = ["p", "f", "c", "kcal"];
  const BK = { p: "ap", f: "af", c: "ac", kcal: "ak" };
  const IDS = { p: "bonusP", f: "bonusF", c: "bonusC", kcal: "bonusK" };
  const SK = ["p", "f", "c", "k", "ap", "af", "ac", "ak", "t"];
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  const r1 = (x) => Math.round(x * 10) / 10;

  // ===== 日タイプの判定 =====
  let lcRaw = null;
  let lcVal = {};
  function logs() {
    let raw = null;
    try {
      raw = localStorage.getItem(STORAGE_KEY);
    } catch {}
    if (raw !== lcRaw) {
      lcRaw = raw;
      try {
        lcVal = JSON.parse(raw || "{}") || {};
      } catch {
        lcVal = {};
      }
    }
    return lcVal;
  }
  function dayTypeFor(d) {
    if (d === currentDateStr) {
      const a = document.getElementById("aNoRecord");
      if (a && a.checked) return "休養日";
      const c = document.querySelector('input[name="dayType"]:checked');
      if (c) return c.value;
    }
    const day = logs()[d];
    const s = day && day.active && day.active.dayType;
    if (VALID.indexOf(s) >= 0) return s;
    try {
      const m = JSON.parse(localStorage.getItem(MAPKEY) || "{}")[d];
      if (m && VALID.indexOf(m.v) >= 0) return m.v;
    } catch {}
    return "通常日";
  }
  window.dayTypeFor = dayTypeFor;
  // ===== 活動日だけ、基本の目標に増量を足す =====
  getEffectiveTargetsForDate = function (dateStr) {
    const t = getBaseTargetsForDate(dateStr);
    const has = KEYS.some((k) => {
      const b = toNum(t[k]);
      return b !== null && b !== 0 && toNum(t[BK[k]]) !== null;
    });
    if (!has || dayTypeFor(dateStr) !== "活動日") return t;
    const r = { ...t };
    KEYS.forEach((k) => {
      const b = toNum(t[k]);
      const inc = toNum(t[BK[k]]);
      if (b === null || b === 0 || inc === null) return;
      r[k] = String(Math.max(0, r1(b + inc)));
    });
    return r;
  };

  // ===== 目標設定に「活動日増量設定」を追加 =====
  const box = document.createElement("div");
  box.style.marginTop = "10px";
  box.innerHTML =
    '<div class="target-title">活動日増量設定(活動日の目標に足す)</div><div class="grid-4">' +
    [["p", "P増量"], ["f", "F増量"], ["c", "C増量"], ["kcal", "kcal増量"]]
      .map(
        ([k, l]) =>
          '<div><label for="' + IDS[k] + '">' + l + '</label>' +
          '<input type="text" id="' + IDS[k] + '" autocomplete="off" placeholder="なし" /></div>'
      )
      .join("") +
    "</div>";
  els.intakeTargetEditor.appendChild(box);
  const bIn = {};
  KEYS.forEach((k) => (bIn[k] = document.getElementById(IDS[k])));
  let auto = null;

  function parseBonus(s) {
    const v = String(s)
      .trim()
      .replace(/[−－ー‐–—]/g, "-")
      .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 65248))
      .replace(/．/g, ".");
    return /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : null;
  }
  function readBonus() {
    const o = {};
    KEYS.forEach((k) => (o[k] = parseBonus(bIn[k].value)));
    return o;
  }
  function mark() {
    KEYS.forEach((k) => {
      bIn[k].style.opacity = k === auto ? ".6" : "";
      bIn[k].style.fontStyle = k === auto ? "italic" : "";
    });
  }
  // 3項目が入力されたら、残り1つを自動計算(kcal = P×4 + F×9 + C×4)
  function recalc(edited) {
    if (edited && edited === auto) auto = null;
    const val = {};
    KEYS.forEach((k) => (val[k] = k === auto ? null : parseBonus(bIn[k].value)));
    const manual = KEYS.filter((k) => val[k] !== null);
    const miss = KEYS.find((k) => val[k] === null);
    if (manual.length === 3 && miss !== edited) {
      let x;
      if (miss === "kcal") x = 4 * val.p + 9 * val.f + 4 * val.c;
      else if (miss === "p") x = (val.kcal - 9 * val.f - 4 * val.c) / 4;
      else if (miss === "f") x = (val.kcal - 4 * val.p - 4 * val.c) / 9;
      else x = (val.kcal - 4 * val.p - 9 * val.f) / 4;
      bIn[miss].value = String(r1(x));
      auto = miss;
    } else if (auto && manual.length !== 3) {
      bIn[auto].value = "";
      auto = null;
    }
    mark();
  }
  function fillBonus() {
    const t = getBaseTargetsForDate(currentDateStr);
    KEYS.forEach((k) => {
      const v = toNum(t[BK[k]]);
      bIn[k].value = v === null ? "" : String(v);
    });
    auto = null;
    const v = readBonus();
    if (
      KEYS.every((k) => v[k] !== null) &&
      Math.abs(v.kcal - (4 * v.p + 9 * v.f + 4 * v.c)) < 0.05
    ) {
      auto = "kcal";
    }
    mark();
  }
  function saveBonus() {
    const b = readBonus();
    const hist = loadTargetHistory();
    let e = hist.find((h) => h.effectiveDate === currentDateStr);
    if (!e) {
      const base = getBaseTargetsForDate(currentDateStr);
      e = {
        effectiveDate: currentDateStr,
        waist: base.waist || "",
        weight: base.weight || "",
        p: base.p || "",
        f: base.f || "",
        c: base.c || "",
        kcal: base.kcal || ""
      };
      hist.push(e);
    }
    e.ap = b.p;
    e.af = b.f;
    e.ac = b.c;
    e.ak = b.kcal;
    e.t = Date.now();
    saveTargetHistory(hist);
    refreshTargetDisplayAndColors();
    kick();
  }
  KEYS.forEach((k) =>
    bIn[k].addEventListener("input", () => {
      recalc(k);
      saveBonus();
    })
  );

  function refreshTargetsUI() {
    const b = getBaseTargetsForDate(currentDateStr);
    els.targetP.value = b.p ?? "";
    els.targetF.value = b.f ?? "";
    els.targetC.value = b.c ?? "";
    els.targetKcal.value = b.kcal ?? "";
    fillBonus();
    refreshTargetDisplayAndColors();
  }

  // 日付を開いたとき・日タイプを切り替えたとき・Textを作り直したときに、目標表示を更新
  const _load = loadDateIntoForm;
  loadDateIntoForm = function (dateStr, applyUrl) {
    _load(dateStr, applyUrl);
    fillBonus();
    refreshTargetDisplayAndColors();
  };
  const _upt = updatePreviewText;
  updatePreviewText = function () {
    _upt();
    refreshTargetDisplayAndColors();
  };
  document.addEventListener("change", (e) => {
    const t = e.target;
    if (t && (t.name === "dayType" || t.id === "aNoRecord")) refreshTargetDisplayAndColors();
  });

  // ===== Gistで、Code_PFCと目標を同期 =====
  let busy = false;
  let again = false;
  let timer = null;
  const editorClosed = () => els.intakeTargetEditor.classList.contains("hidden");

  function token() {
    try {
      return localStorage.getItem(TKEY) || "";
    } catch {
      return "";
    }
  }
  function msg(x) {
    const s = x && x.st;
    if (s === 401) return "トークンが正しくないか、期限切れです";
    if (s === 403 || s === 429) return "権限不足か、利用制限です";
    if (s === 404) return "Gistが見つかりません";
    return "通信できませんでした";
  }
  function gh(method, path, body) {
    const o = {
      method: method,
      cache: "no-store",
      headers: { Authorization: "Bearer " + token() }
    };
    if (body) {
      o.headers["Content-Type"] = "application/json";
      o.body = JSON.stringify(body);
    }
    return fetch("https://api.github.com" + path, o).then((r) =>
      r
        .json()
        .catch(() => null)
        .then((d) => ({ ok: r.ok, st: r.status, d: d }))
    );
  }
  function findId() {
    let id = "";
    try {
      id = localStorage.getItem(IDKEY) || "";
    } catch {}
    if (id) return Promise.resolve(id);
    const look = (page) =>
      gh("GET", "/gists?per_page=100&page=" + page).then((x) => {
        if (!x.ok) throw x;
        const l = (x.d || []).filter((g) => g.files && g.files[DTFILE]);
        if (l.length) {
          l.sort((a, b) => (a.created_at < b.created_at ? -1 : 1));
          return l[0].id;
        }
        if ((x.d || []).length === 100 && page < 3) return look(page + 1);
        return "";
      });
    return look(1).then((i) => {
      if (i) {
        try {
          localStorage.setItem(IDKEY, i);
        } catch {}
      }
      return i;
    });
  }

  const num0 = (v) => {
    const n = toNum(v);
    return n !== null && n >= 0 ? n : 0;
  };
  function localMap() {
    const out = {};
    loadTargetHistory().forEach((h) => {
      if (!DATE_RE.test(h.effectiveDate)) return;
      const e = {
        p: num0(h.p),
        f: num0(h.f),
        c: num0(h.c),
        k: num0(h.kcal),
        ap: toNum(h.ap),
        af: toNum(h.af),
        ac: toNum(h.ac),
        ak: toNum(h.ak),
        t: typeof h.t === "number" ? h.t : 0
      };
      const empty =
        !e.p && !e.f && !e.c && !e.k && [e.ap, e.af, e.ac, e.ak].every((v) => v === null);
      if (!empty) out[h.effectiveDate] = e;
    });
    return out;
  }
  function okE(e) {
    if (!e || typeof e !== "object") return null;
    const o = {};
    for (const k of ["p", "f", "c", "k"]) {
      const n = toNum(e[k]);
      if (n === null || n < 0) return null;
      o[k] = n;
    }
    for (const k of ["ap", "af", "ac", "ak"]) {
      o[k] = e[k] === null || e[k] === undefined ? null : toNum(e[k]);
    }
    const t = Number(e.t);
    if (!Number.isFinite(t)) return null;
    o.t = t;
    return o;
  }
  const same = (a, b) => SK.every((k) => a[k] === b[k]);

  function applyLocal(map) {
    const hist = loadTargetHistory();
    Object.keys(map).forEach((d) => {
      const w = map[d];
      let e = hist.find((h) => h.effectiveDate === d);
      if (!e) {
        e = { effectiveDate: d }; // 胴囲・体重の目標は入れない(前の値を引き継ぐ)
        hist.push(e);
      }
      e.p = w.p ? String(w.p) : "";
      e.f = w.f ? String(w.f) : "";
      e.c = w.c ? String(w.c) : "";
      e.kcal = w.k ? String(w.k) : "";
      e.ap = w.ap;
      e.af = w.af;
      e.ac = w.ac;
      e.ak = w.ak;
      e.t = w.t;
    });
    saveTargetHistory(hist);
  }

  function run() {
    if (!token()) return;
    if (busy) {
      again = true;
      return;
    }
    busy = true;
    findId()
      .then((id) => {
        if (!id) return false;
        return gh("GET", "/gists/" + id).then((x) => {
          if (x.st === 404) {
            try {
              localStorage.removeItem(IDKEY);
            } catch {}
          }
          if (!x.ok) throw x;
          const f = x.d && x.d.files && x.d.files[FILE];
          let rm = {};
          try {
            rm = f && f.content ? JSON.parse(f.content) : {};
          } catch {
            rm = {};
          }
          if (!rm || typeof rm !== "object" || Array.isArray(rm)) rm = {};
          const lm = localMap();
          const out = Object.assign({}, rm);
          const toApply = {};
          const keys = {};
          let push = false;
          Object.keys(rm).forEach((k) => (keys[k] = 1));
          Object.keys(lm).forEach((k) => (keys[k] = 1));
          Object.keys(keys).forEach((d) => {
            if (!DATE_RE.test(d)) return;
            const l = lm[d] || null;
            const r = okE(rm[d]);
            const w = l && r ? (l.t > r.t ? l : r) : l || r;
            if (!w) return;
            out[d] = w;
            if (!r || !same(r, w)) push = true;
            if (!l || !same(l, w)) toApply[d] = w;
          });
          let applied = false;
          if (Object.keys(toApply).length && editorClosed()) {
            applyLocal(toApply);
            applied = true;
          }
          if (!push) return applied;
          const fl = {};
          fl[FILE] = { content: JSON.stringify(out) };
          return gh("PATCH", "/gists/" + id, { files: fl }).then((y) => {
            if (!y.ok) throw y;
            return applied;
          });
        });
      })
      .then((applied) => {
        busy = false;
        if (applied) refreshTargetsUI();
        if (again) {
          again = false;
          run();
        }
      })
      .catch((e) => {
        busy = false;
        again = false;
        els.syncStatus.textContent = "目標同期: " + msg(e);
      });
  }
  function kick() {
    clearTimeout(timer);
    timer = setTimeout(run, 400);
  }

  [els.targetP, els.targetF, els.targetC, els.targetKcal].forEach((el) =>
    el.addEventListener("input", kick)
  );
  els.toggleIntakeTargetBtn.addEventListener("click", () => {
    if (editorClosed()) kick();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && token()) run();
  });

  refreshTargetsUI();
  if (token()) run();
})();
