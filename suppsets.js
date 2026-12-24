(function () {
  const PKEY = "code_life_supp_presets_v1";
  const HMB = "HMB1000mg";
  const AMINO = "アミノ酸1200mg";
  const PERIODS = ["morning", "night"];

  // ===== プリセット一覧(名前の配列) =====
  function readPresets() {
    try {
      const raw = localStorage.getItem(PKEY);
      if (raw === null) return [HMB, AMINO];
      const a = JSON.parse(raw);
      if (!Array.isArray(a)) return [HMB, AMINO];
      const out = [];
      a.forEach((n) => {
        const s = String(n).trim();
        if (s && out.indexOf(s) < 0) out.push(s);
      });
      return out;
    } catch {
      return [HMB, AMINO];
    }
  }
  function writePresets(list) {
    try {
      localStorage.setItem(PKEY, JSON.stringify(list));
    } catch {}
  }
  let presets = readPresets();

  // ===== 今開いている日の選択(朝・夜) =====
  const sel = { morning: new Set(), night: new Set() };
  function loadSel(d) {
    const sp = (((loadAllLogs()[d] || {}).intake || {}).supplements) || {};
    PERIODS.forEach((p) => {
      const s = sp[p] || {};
      const set = new Set();
      if (Array.isArray(s.items)) {
        s.items.forEach((n) => set.add(n));
      } else {
        if (s.hmb) set.add(HMB);
        if (s.amino) set.add(AMINO);
      }
      sel[p] = set;
    });
  }
  // プリセット + 選択中だが一覧にない名前(削除・改名済みの過去分)
  function namesFor(p) {
    const extra = [...sel[p]].filter((n) => presets.indexOf(n) < 0);
    return presets.concat(extra);
  }

  // ===== 今までのチェックボックスの行は隠す(部品は残す) =====
  const oldRow = {
    morning: els.mSuppHmb.closest(".row"),
    night: els.nSuppHmb.closest(".row")
  };
  PERIODS.forEach((p) => {
    if (oldRow[p]) oldRow[p].style.display = "none";
  });

  // ===== 新しいボタン行 =====
  const pillRow = {};
  PERIODS.forEach((p) => {
    const row = document.createElement("div");
    row.className = "row";
    row.style.cssText = "margin-bottom:6px;flex-wrap:wrap;";
    oldRow[p].parentNode.insertBefore(row, oldRow[p]);
    pillRow[p] = row;
  });

  function renderPills() {
    PERIODS.forEach((p) => {
      const row = pillRow[p];
      row.innerHTML = "";
      const names = namesFor(p);
      if (!names.length) {
        const none = document.createElement("span");
        none.style.cssText = "color:var(--muted);font-size:.85rem;";
        none.textContent = "プリセットなし(右上の「プリセット編集」で追加)";
        row.appendChild(none);
        return;
      }
      names.forEach((name) => {
        const on = sel[p].has(name);
        const lab = document.createElement("label");
        lab.className = "check-pill" + (on ? " on" : "");
        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.checked = on;
        lab.appendChild(cb);
        lab.appendChild(document.createTextNode(" " + name));
        cb.addEventListener("change", () => {
          if (cb.checked) sel[p].add(name);
          else sel[p].delete(name);
          lab.classList.toggle("on", cb.checked);
          if (!isTextManuallyEdited) updatePreviewText();
        });
        row.appendChild(lab);
      });
    });
  }

  // ===== プリセット編集(朝の見出しの右にボタン) =====
  const titles = [...document.querySelectorAll(".sub-title")];
  const mTitle = titles.find((e) => e.textContent.trim() === "サプリメント - 朝");
  const panel = document.createElement("div");
  panel.className = "target-box hidden";
  panel.style.marginBottom = "8px";
  const editBtn = document.createElement("button");
  editBtn.type = "button";
  editBtn.className = "mini-btn";
  editBtn.textContent = "プリセット編集";
  if (mTitle) {
    mTitle.style.display = "flex";
    mTitle.style.justifyContent = "space-between";
    mTitle.style.alignItems = "center";
    mTitle.appendChild(editBtn);
    mTitle.parentNode.insertBefore(panel, mTitle.nextSibling);
  }
  editBtn.addEventListener("click", () => {
    const open = panel.classList.contains("hidden");
    panel.classList.toggle("hidden", !open);
    editBtn.textContent = open ? "閉じる" : "プリセット編集";
    if (open) renderEdit();
  });

  function afterChange() {
    writePresets(presets);
    renderPills();
    renderEdit();
    if (!isTextManuallyEdited) updatePreviewText();
  }
  function rename(i, v) {
    const name = v.trim();
    const old = presets[i];
    if (!name || name === old) return renderEdit();
    if (presets.indexOf(name) >= 0) {
      alert("同じ名前があります。");
      return renderEdit();
    }
    presets[i] = name;
    PERIODS.forEach((p) => {
      if (sel[p].has(old)) {
        sel[p].delete(old);
        sel[p].add(name);
      }
    });
    afterChange();
  }
  function remove(i) {
    if (!confirm("「" + presets[i] + "」を削除しますか?\n過去の記録は変わりません。")) return;
    presets.splice(i, 1);
    afterChange();
  }
  function add(v) {
    const name = v.trim();
    if (!name) return;
    if (presets.indexOf(name) >= 0) {
      alert("同じ名前があります。");
      return;
    }
    presets.push(name);
    afterChange();
  }
  function renderEdit() {
    panel.innerHTML = "";
    presets.forEach((name, i) => {
      const row = document.createElement("div");
      row.style.cssText = "display:flex;gap:6px;margin-bottom:6px;";
      const inp = document.createElement("input");
      inp.type = "text";
      inp.value = name;
      inp.style.flex = "1";
      inp.addEventListener("change", () => rename(i, inp.value));
      const del = document.createElement("button");
      del.type = "button";
      del.className = "danger-btn";
      del.textContent = "削除";
      del.addEventListener("click", () => remove(i));
      row.append(inp, del);
      panel.appendChild(row);
    });
    const addRow = document.createElement("div");
    addRow.style.cssText = "display:flex;gap:6px;";
    const ni = document.createElement("input");
    ni.type = "text";
    ni.placeholder = "新しいサプリ名";
    ni.style.flex = "1";
    const nb = document.createElement("button");
    nb.type = "button";
    nb.className = "accent-btn";
    nb.textContent = "追加";
    nb.addEventListener("click", () => add(ni.value));
    addRow.append(ni, nb);
    panel.appendChild(addRow);
  }

  // ===== 保存データ・Textへの反映 =====
  const _collect = collectCurrentDayState;
  collectCurrentDayState = function () {
    const s = _collect();
    const sp = s.intake.supplements;
    PERIODS.forEach((p) => {
      const items = namesFor(p).filter((n) => sel[p].has(n));
      sp[p] = Object.assign({}, sp[p], {
        items: items,
        hmb: items.indexOf(HMB) >= 0,
        amino: items.indexOf(AMINO) >= 0
      });
    });
    return s;
  };

  formatSuppPeriod = function (label, s) {
    const items = [];
    if (s && Array.isArray(s.items)) {
      s.items.forEach((n) => items.push(n));
    } else {
      if (s && s.hmb) items.push(HMB);
      if (s && s.amino) items.push(AMINO);
    }
    if (s && s.custom) items.push(s.custom);
    return `${label}: ${items.length ? items.join(", ") : "なし"}`;
  };

  // 日付を開く前に、その日の選択を読み込む(Textを正しく作るため)
  const _load = loadDateIntoForm;
  loadDateIntoForm = function (dateStr, applyUrl) {
    loadSel(dateStr);
    _load(dateStr, applyUrl);
    renderPills();
  };
  // ===== JSONバックアップ用:外から一覧を読み書きできるようにする =====
  window.getSuppPresets = function () {
    return presets.slice();
  };
  window.setSuppPresets = function (list) {
    const out = [];
    (Array.isArray(list) ? list : []).forEach((n) => {
      const s = String(n).trim();
      if (s && out.indexOf(s) < 0) out.push(s);
    });
    presets = out;
    writePresets(presets);
    renderPills();
    if (!panel.classList.contains("hidden")) renderEdit();
  };
    // JSON読み込み時に、バックアップ内のプリセット一覧も戻す
  els.importFileInput.addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || "{}"));
        if (parsed && Array.isArray(parsed.supplementPresets)) {
          window.setSuppPresets(parsed.supplementPresets);
        }
      } catch {}
    };
    reader.readAsText(file);
  });
  // 起動時
  loadSel(currentDateStr);
  renderPills();
  updatePreviewText();
})();
