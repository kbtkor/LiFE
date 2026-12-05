(function () {
  // ===== スタイル =====
  const st = document.createElement("style");
  st.textContent = `
.my-count{flex:0 0 auto;min-width:26px;height:26px;padding:0 6px;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;border:1px solid var(--border);border-radius:6px;background:var(--subcard);color:var(--accent);font-size:.8rem;font-weight:700;}
#myListItems .activity-item .my-name{min-height:26px;display:flex;align-items:center;}
.my-edit-row{display:flex;justify-content:flex-end;gap:8px;margin-top:6px;}
#myListItems:not(.reorder) .item-actions{display:none;}
`;
  document.head.appendChild(st);

  // ===== 累計活動日数:その略名の活動が記録された日の数 =====
  function countMap() {
    const logs = loadAllLogs();
    const map = {};
    Object.keys(logs).forEach((d) => {
      const acts = logs[d] && logs[d].active && logs[d].active.activities;
      if (!Array.isArray(acts)) return;
      const seen = new Set();
      acts.forEach((a) => {
        const n = String((a && a.name) || "").trim();
        if (n) seen.add(n);
      });
      seen.forEach((n) => {
        map[n] = (map[n] || 0) + 1;
      });
    });
    return map;
  }

  function countOf(map, item) {
    return map[String(item.shortName || "").trim()] || 0;
  }

  // ===== 各行の組み替え =====
  function restructure() {
    const list = loadMyList();
    const counts = countMap();
    [...els.myListItems.children].forEach((card, i) => {
      const item = list[i];
      if (!item || card.querySelector(".my-count")) return;
      const info = card.firstElementChild;
      const actions = card.querySelector(".item-actions");
      if (!info || !actions) return;

      // 略名の左に累計活動日数
      const box = document.createElement("span");
      box.className = "my-count";
      box.textContent = String(countOf(counts, item));
      card.insertBefore(box, info);

      // ボタンの振り分け
      const btns = [...actions.children];
      const text = (b) => b.textContent.trim();
      const del = btns.find((b) => text(b) === "削除");
      const edit = btns.find((b) => text(b) === "編集");
      btns.forEach((b) => {
        if (text(b) === "↑" || text(b) === "↓") b.classList.add("ml-arrow");
      });
      if (del) del.classList.add("ml-del");

      // 削除と編集は、開いた枠の右下に並べる(左が削除、右が編集)
      const det = info.querySelector(".my-detail");
      if (det && (del || edit)) {
        const row = document.createElement("div");
        row.className = "my-edit-row";
        if (del) row.appendChild(del);
        if (edit) row.appendChild(edit);
        det.appendChild(row);
      }
    });
  }

  function updateCounts() {
    const list = loadMyList();
    const counts = countMap();
    [...els.myListItems.children].forEach((card, i) => {
      const b = card.querySelector(".my-count");
      const item = list[i];
      if (b && item) b.textContent = String(countOf(counts, item));
    });
  }

  const _renderMy = renderMyList;
  renderMyList = function () {
    _renderMy();
    restructure();
  };
  restructure();

  // ===== 削除の確認 =====
  els.myListItems.addEventListener(
    "click",
    (e) => {
      const b = e.target.closest(".ml-del");
      if (!b) return;
      const card = b.closest(".activity-item");
      const nameEl = card && card.querySelector(".my-name");
      const name = nameEl ? nameEl.textContent : "";
      if (!confirm("「" + name + "」をMyリストから削除しますか?\n(過去の記録は消えません)")) {
        e.stopPropagation();
        e.preventDefault();
      }
    },
    true
  );

  // Myリストページを開いたとき、日数を数え直す
  const _switchPage = switchPage;
  switchPage = function (name) {
    _switchPage(name);
    if (name === "mylist") updateCounts();
  };

  // ===== 「並び変え」ボタン(見出しの右端) =====
  const title = els.myListItems.closest(".card").querySelector(".section-title");
  const rbtn = document.createElement("button");
  rbtn.type = "button";
  rbtn.className = "mini-btn";
  rbtn.textContent = "並び変え";
  rbtn.addEventListener("click", () => {
    const on = els.myListItems.classList.toggle("reorder");
    rbtn.textContent = on ? "完了" : "並び変え";
  });
  title.appendChild(rbtn);
})();
