(function () {
  // Vitalsグラフ:脈拍を右の縦軸にする(血圧は左のまま)
  const _draw = drawLineChart;
  drawLineChart = function (canvas, labels, seriesList) {
    if (canvas && canvas.id === "vitalsChart") {
      seriesList.forEach((s) => {
        s.int = true;
        if (String(s.label).indexOf("脈拍") >= 0) s.axis = "right";
      });
    }
    return _draw(canvas, labels, seriesList);
  };
})();
