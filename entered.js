(function () {
  const $ = (id) => document.getElementById(id);

  // 入力済みの判定:空欄でなく、数字なら「0」も入力済み
  const entered = (el) => {
    const s = String(el.value == null ? "" : el.value).trim();
    return s !== "" && Number.isFinite(Number(s));
  };

  // 赤枠の対象と、それぞれの「記録なし」
  const groups = () => [
    { skip: els.mNoRecord, inputs: [els.mBpSys, els.mBpDia, els.mHr] },
    { skip: els.nNoRecord, inputs: [els.nBpSys, els.nBpDia, els.nHr] },
    {
      skip: $("bNoRecord"),
      inputs: [els.waist, els.weight, els.bfp, els.bmi, els.visceralFat, els.bmr, els.bodyTemp]
    },
    { skip: $("iNoRecord"), inputs: [els.pGrams, els.fGrams, els.cGrams, els.kcal] },
    { skip: $("aNoRecord"), inputs: [els.activeKcal, els.cardioLoad, $("steps")] }
  ];

  const _ubw = updateBlankWarnings;
  updateBlankWarnings = function () {
    _ubw();
    groups().forEach((g) => {
      const skipped = !!(g.skip && g.skip.checked);
      g.inputs.forEach((el) => {
        if (el) el.classList.toggle("err-border", !(skipped || entered(el)));
      });
    });
  };
  updateBlankWarnings();
})();
