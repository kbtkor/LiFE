(function () {
  const KEY = "code_life_daytype_draft_v1";
  const VALID = ["活動日", "通常日", "休養日"];
  const MAPKEY = "code_life_dtmap_v1";
  const TKEY = "code_life_ghkey";
  const IDKEY = "code_life_gistid";
  const FILE = "code_daytype_sync.json";

  function readDrafts() {
    try {
      const o = JSON.parse(localStorage.getItem(KEY) || "{}");
      return o && typeof o === "object" && !Array.isArray(o) ? o : {};
    } catch {
      return {};
    }
  }
  function writeDrafts(o) {
    try {
      localStorage.setItem(KEY, JSON.stringify(o));
    } catch {}
  }

  // 保存済みと同じ下書き、14日より古い下書きは消す
  function pruneDrafts() {
    const drafts = readDrafts();
    const logs = loadAllLogs();
    const cutoff = shiftDate(getTodayISO(), -14);
    let changed = false;
    Object.keys(drafts).forEach((d) => {
      const saved = logs[d] && logs[d].active && logs[d].active.dayType;
      if (saved === drafts[d] || d < cutoff || VALID.indexOf(drafts[d]) < 0) {
        delete drafts[d];
        changed = true;
      }
    });
    if (changed) writeDrafts(drafts);
    return drafts;
  }

  function setRadio(v) {
    document.querySelectorAll('input[name="dayType"]').forEach((i) => {
      i.checked = i.value === v;
      i.parentElement.classList.toggle("on", i.checked);
    });
  }

  // ===== 同期用の日タイプ表(日付 → {v:日タイプ, t:選んだ時刻}) =====
  function readMap() {
    try {
      const o = JSON.parse(localStorage.getItem(MAPKEY) || "{}");
      return o && typeof o === "object" && !Array.isArray(o) ? o : {};
    } catch {
      return {};
    }
  }
  function writeMap(o) {
    try {
      localStorage.setItem(MAPKEY, JSON.stringify(o));
    } catch {}
  }
  function ok(e) {
    return e && VALID.indexOf(e.v) >= 0 && typeof e.t === "number"
      ? { v: e.v, t: e.t }
      : null;
  }
  function token() {
    try {
      return localStorage.getItem(TKEY) || "";
    } catch {
      return "";
    }
  }

  // 保存済みの日タイプ(t=0)と下書き(t=1)を、表に足す
  function seedMap(m) {
    const logs = loadAllLogs();
    const drafts = readDrafts();
    Object.keys(logs).forEach((d) => {
      const s = logs[d] && logs[d].active && logs[d].active.dayType;
      if (VALID.indexOf(s) >= 0 && !m[d]) m[d] = { v: s, t: 0 };
    });
    Object.keys(drafts).forEach((d) => {
      if (VALID.indexOf(drafts[d]) >= 0 && (!m[d] || m[d].t === 0)) {
        m[d] = { v: drafts[d], t: 1 };
      }
    });
  }

  // その日の同期された日タイプを、画面に反映
  function applyDate(dateStr) {
    const e = ok(readMap()[dateStr]);
    if (!e || e.t <= 0) return false;
    const c = document.querySelector('input[name="dayType"]:checked');
    if (c && c.value === e.v) return false;
    setRadio(e.v);
    const d = readDrafts();
    d[dateStr] = e.v;
    writeDrafts(d);
    return true;
  }

  // ===== 日タイプを選んだ時点で、下書きと同期表に覚える =====
  document.addEventListener("change", (e) => {
    const t = e.target;
    if (!t || t.name !== "dayType") return;
    const drafts = readDrafts();
    drafts[currentDateStr] = t.value;
    writeDrafts(drafts);
    const m = readMap();
    m[currentDateStr] = { v: t.value, t: Date.now() };
    writeMap(m);
    kick();
  });

  // ===== 保存したら、その日の下書きを消す =====
  els.saveAndCopyBtn.addEventListener("click", () => {
    const drafts = readDrafts();
    if (drafts[currentDateStr] !== undefined) {
      delete drafts[currentDateStr];
      writeDrafts(drafts);
    }
  });

  // ===== 日付を開いたとき(取り込み・日付移動を含む):下書きと同期を復元 =====
  const _load = loadDateIntoForm;
  loadDateIntoForm = function (dateStr, applyUrl) {
    _load(dateStr, applyUrl);
    const t = pruneDrafts()[dateStr];
    if (VALID.indexOf(t) >= 0) {
      setRadio(t);
      if (!isTextManuallyEdited) updatePreviewText();
    }
    if (applyDate(dateStr) && !isTextManuallyEdited) updatePreviewText();
  };

  // ===== 起動時:保存済みの日タイプ、または下書きを復元 =====
  const draft = pruneDrafts()[currentDateStr];
  const day = loadAllLogs()[currentDateStr] || {};
  const saved = day.active && day.active.dayType;
  const t0 = VALID.indexOf(draft) >= 0 ? draft : saved;
  if (VALID.indexOf(t0) >= 0) setRadio(t0);
  updatePreviewText();

  // ===== GitHubのGistで、Code_PFCと日タイプを同期 =====
  let busy = false;
  let again = false;
  let timer = null;

  function show(text, isErr) {
    if (!btn) return;
    btn.textContent = text;
    btn.style.color = isErr ? "#ff7b6b" : "inherit";
    btn.style.opacity = isErr ? "1" : ".7";
  }
  function gerr(x) {
    const s = x && x.st;
    if (s === 401) return { m: "トークンが正しくないか、期限切れです" };
    if (s === 403 || s === 429) return { m: "権限不足か、利用制限です(gist権限が必要)" };
    if (s === 404) return { m: "Gistが見つかりません" };
    return { m: "エラー " + (s || "") };
  }
  function gh(method, path, body) {
    const o = {
      method: method,
      cache: "no-store",
      headers: { Authorization: "Bearer " + token() },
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
  function find(page) {
    return gh("GET", "/gists?per_page=100&page=" + page).then((x) => {
      if (!x.ok) throw gerr(x);
      const l = (x.d || []).filter((g) => g.files && g.files[FILE]);
      if (l.length) return l;
      if ((x.d || []).length === 100 && page < 3) return find(page + 1);
      return [];
    });
  }
  function findId() {
    let id = "";
    try {
      id = localStorage.getItem(IDKEY) || "";
    } catch {}
    if (id) return Promise.resolve(id);
    return find(1)
      .then((l) => {
        if (l.length) {
          l.sort((a, b) => (a.created_at < b.created_at ? -1 : 1));
          return l[0].id;
        }
        const f = {};
        f[FILE] = { content: "{}" };
        return gh("POST", "/gists", {
          description: "Code daytype sync",
          public: false,
          files: f,
        }).then((y) => {
          if (!y.ok || !y.d || !y.d.id) throw gerr(y);
          return y.d.id;
        });
      })
      .then((i) => {
        try {
          localStorage.setItem(IDKEY, i);
        } catch {}
        return i;
      });
  }

  function run() {
    if (!token()) return;
    if (busy) {
      again = true;
      return;
    }
    busy = true;
    show("同期: 通信中…");
    findId()
      .then((id) =>
        gh("GET", "/gists/" + id).then((x) => {
          if (x.st === 404) {
            try {
              localStorage.removeItem(IDKEY);
            } catch {}
          }
          if (!x.ok) throw gerr(x);
          const f = x.d && x.d.files && x.d.files[FILE];
          let rm = {};
          try {
            rm = f && f.content ? JSON.parse(f.content) : {};
          } catch {
            rm = {};
          }
          if (!rm || typeof rm !== "object" || Array.isArray(rm)) rm = {};
          const lm = readMap();
          seedMap(lm);
          const out = {};
          const keys = {};
          let changed = false;
          let push = false;
          Object.keys(rm).forEach((k) => (keys[k] = 1));
          Object.keys(lm).forEach((k) => (keys[k] = 1));
          Object.keys(keys).forEach((k) => {
            const l = ok(lm[k]);
            const r = ok(rm[k]);
            const w = l && r ? (l.t > r.t ? l : r) : l || r;
            if (!w) return;
            out[k] = w;
            if (!r || r.v !== w.v || r.t !== w.t) push = true;
            if (!l || l.v !== w.v || l.t !== w.t) changed = true;
          });
          writeMap(out);
          const fin = () => changed;
          if (!push) return fin();
          const fl = {};
          fl[FILE] = { content: JSON.stringify(out) };
          return gh("PATCH", "/gists/" + id, { files: fl }).then((y) => {
            if (!y.ok) throw gerr(y);
            return fin();
          });
        })
      )
      .then((changed) => {
        busy = false;
        show("同期: 済み");
        if (changed && applyDate(currentDateStr) && !isTextManuallyEdited) {
          updatePreviewText();
        }
        if (again) {
          again = false;
          run();
        }
      })
      .catch((e) => {
        busy = false;
        again = false;
        show("同期: " + (e && e.m ? e.m : "通信できませんでした"), true);
      });
  }
  function kick() {
    clearTimeout(timer);
    timer = setTimeout(run, 400);
  }

  function setup() {
    let v;
    if (!token()) {
      v = prompt("GitHubのトークン(gistだけの権限)を貼り付けてください。");
      if (v === null) return;
      v = v.trim();
      if (!v) return;
    } else {
      v = prompt(
        "新しいトークンを貼り付けると置き換えます。\n空欄でOKを押すと、今すぐ同期します。\n「削除」と入力すると、同期を解除します。"
      );
      if (v === null) return;
      v = v.trim();
      if (v === "削除") {
        try {
          localStorage.removeItem(TKEY);
          localStorage.removeItem(IDKEY);
        } catch {}
        show("同期: 未設定");
        return;
      }
      if (!v) {
        run();
        return;
      }
    }
    if (/[^\x21-\x7E]/.test(v)) {
      alert("トークンに使えない文字が含まれています。トークンだけをコピーして、もう一度貼り付けてください。");
      return;
    }
    try {
      localStorage.setItem(TKEY, v);
      localStorage.removeItem(IDKEY);
    } catch {
      show("同期: トークンを保存できませんでした", true);
      return;
    }
    run();
  }

  // 日タイプのボタンの下に「同期」リンクを置く
  let btn = null;
  const radios = document.querySelectorAll('input[name="dayType"]');
  const host =
    radios.length && radios[0].parentElement
      ? radios[0].parentElement.parentElement
      : null;
  if (host && host.parentNode) {
    const line = document.createElement("div");
    line.style.cssText = "text-align:right;margin-top:2px";
    btn = document.createElement("button");
    btn.type = "button";
    btn.style.cssText =
      "background:none;border:0;padding:4px 0;font-size:12px;opacity:.7;text-decoration:underline;color:inherit;font-family:inherit";
    btn.addEventListener("click", setup);
    line.appendChild(btn);
    host.parentNode.insertBefore(line, host.nextSibling);
    show(token() ? "同期: 通信中…" : "同期: 未設定");
  }

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && token()) run();
  });
  if (token()) run();
})();
