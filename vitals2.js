(function () {
  // Vitalsのカード:血圧のグラフの下に、脈拍のグラフを足す
  const vc = document.getElementById("vitalsChart");
  if (vc && !document.getElementById("pulseChart")) {
    const pc = document.createElement("canvas");
    pc.id = "pulseChart";
    pc.className = "chart";
    pc.width = 560;
    pc.height = 200;
    pc.style.marginTop = "10px";
    vc.insertAdjacentElement("afterend", pc);
  }

  // Vitalsのグラフを、血圧(上)と脈拍(下)に分けて描く
  const _draw = drawLineChart;
  drawLineChart = function (canvas, labels, seriesList) {
    if (canvas && canvas.id === "vitalsChart") {
      const isPulse = (s) => String(s.label).indexOf("脈拍") >= 0;
      const bp = seriesList.filter((s) => !isPulse(s)).map((s) => ({ ...s, int: true }));
      const pulse = seriesList
        .filter(isPulse)
        .map((s) => ({ ...s, int: true, dash: undefined, row: 0 }));
      const pc = document.getElementById("pulseChart");
      if (pc) _draw(pc, labels, pulse);
      return _draw(canvas, labels, bp);
    }
    return _draw(canvas, labels, seriesList);
  };
})();
