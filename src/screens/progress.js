// Progress screen: exercise list, then one exercise's records, chart and sessions.
import { h } from "../dom.js";
import { chartGeometry } from "../chart.js";
import { formatMax, formatWeight } from "../rules.js";
import { exerciseNames, progressPoints, records, sessionsFor } from "../stats.js";

const W = 320;
const H = 140;
const PAD = 12;

const formatSet = (set) => `${formatWeight(set.weightKg)}×${set.reps}`;
const unit = (weightKg) => `${formatWeight(weightKg)}${weightKg === 0 ? "" : " kg"}`;

// Only numbers go into the markup; labels are added as text elsewhere.
function chart(points) {
  const { path, dots } = chartGeometry(points, W, H, PAD);
  const svg = h("div", { class: "chart" });
  svg.innerHTML =
    `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Best estimated max per session">` +
    `<path d="${path}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round"/>` +
    dots.map((d) => `<circle cx="${d.x.toFixed(1)}" cy="${d.y.toFixed(1)}" r="4" fill="var(--accent)"/>`).join("") +
    "</svg>";
  return svg;
}

function detail(ctx, name) {
  const points = progressPoints(ctx.data, name);
  const best = records(ctx.data, name);
  return h(
    "section",
    { class: "progress" },
    h("button", { type: "button", class: "back", onclick: () => ctx.go("progress") }, "‹ All exercises"),
    h("h2", {}, name),
    h(
      "div",
      { class: "records" },
      h("div", {}, h("span", { class: "label" }, "Best estimated max"), h("strong", {}, `${formatMax(best.bestMax.value)} kg`),
        h("span", { class: "label" }, `${formatSet(best.bestMax.set)} · ${best.bestMax.date}`)),
      h("div", {}, h("span", { class: "label" }, "Heaviest"), h("strong", {}, unit(best.heaviest.weightKg)),
        h("span", { class: "label" }, best.heaviest.date)),
    ),
    chart(points),
    h("p", { class: "chart-dates" }, h("span", {}, points[0].date), points.length > 1 && h("span", {}, points[points.length - 1].date)),
    h(
      "ul",
      { class: "sessions" },
      sessionsFor(ctx.data, name).map((s) => h("li", {}, h("span", { class: "label" }, s.date), s.sets.map(formatSet).join(", "))),
    ),
  );
}

export function render(ctx) {
  const names = exerciseNames(ctx.data);
  if (ctx.detail && names.includes(ctx.detail)) return detail(ctx, ctx.detail);
  return h(
    "section",
    { class: "progress" },
    names.length === 0
      ? h("p", { class: "empty" }, "No exercises yet. Log a set on Today.")
      : h("ul", { class: "exercise-list" }, names.map((name) => h("li", {}, h("button", { type: "button", onclick: () => ctx.go("progress", name) }, name)))),
  );
}
