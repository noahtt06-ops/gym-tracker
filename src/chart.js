// Pure SVG chart geometry. x spreads by day count between dates, y by value (larger is higher).
const day = (date) => Date.UTC(...date.split("-").map((n, i) => (i === 1 ? n - 1 : +n))) / 86400000;

export function chartGeometry(points, width, height, pad) {
  if (points.length === 0) return { path: "", dots: [], yMin: 0, yMax: 0 };
  const values = points.map((p) => p.value);
  let yMin = Math.min(...values);
  let yMax = Math.max(...values);
  if (yMin === yMax) {
    yMin -= 1;
    yMax += 1;
  }
  const first = day(points[0].date);
  const span = day(points[points.length - 1].date) - first;
  const dots = points.map((p) => ({
    x: span === 0 ? width / 2 : pad + ((day(p.date) - first) / span) * (width - 2 * pad),
    y: height - pad - ((p.value - yMin) / (yMax - yMin)) * (height - 2 * pad),
  }));
  const path = dots.map((d, i) => `${i === 0 ? "M" : "L"}${d.x.toFixed(1)} ${d.y.toFixed(1)}`).join(" ");
  return { path, dots, yMin, yMax };
}
