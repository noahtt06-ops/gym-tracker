// History screen: past workouts (edit, delete) and backup (export, import).
import { h } from "../dom.js";
import { deleteWorkout, parseData } from "../data.js";
import { cleanName, localDate, nameKey } from "../rules.js";
import { workoutEditor } from "./today.js";

function exportData(ctx) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(ctx.data, null, 2)], { type: "application/json" }));
  const link = h("a", { href: url, download: `gym-tracker-${localDate(new Date())}.json` });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

async function importFile(ctx, input) {
  const file = input.files[0];
  input.value = "";
  if (!file) return;
  let text;
  try {
    text = await file.text();
  } catch {
    return ctx.showMessage("Could not read the file.");
  }
  const result = parseData(text);
  if (!result.ok) return ctx.showMessage(result.error);
  if (confirm(`Replace all ${ctx.data.workouts.length} workouts with the ${result.data.workouts.length} in this file?`)) {
    ctx.commit(result.data);
  }
}

const exerciseList = (workout) =>
  workout.sets
    .map((s) => cleanName(s.exercise))
    .filter((name, i, names) => names.findIndex((n) => nameKey(n) === nameKey(name)) === i)
    .join(", ");

function backup(ctx) {
  const input = h("input", { type: "file", accept: "application/json,.json", hidden: true, onchange: () => importFile(ctx, input) });
  return h(
    "section",
    { class: "backup" },
    h("h2", {}, "Backup"),
    h("div", { class: "row actions" },
      h("button", { type: "button", onclick: () => exportData(ctx) }, "Export"),
      h("button", { type: "button", onclick: () => input.click() }, "Import")),
    input,
  );
}

export function render(ctx) {
  const workout = ctx.data.workouts.find((w) => w.id === ctx.detail);
  if (workout) {
    return h(
      "section",
      { class: "history" },
      h("button", { type: "button", class: "back", onclick: () => ctx.go("history") }, "‹ All workouts"),
      h("h2", {}, workout.date),
      workoutEditor(ctx, workout),
      h("button", {
        type: "button", class: "danger",
        onclick: () => {
          if (confirm(`Delete the workout on ${workout.date}?`) && ctx.commit(deleteWorkout(ctx.data, workout.id))) ctx.go("history");
        },
      }, "Delete workout"),
    );
  }
  const workouts = [...ctx.data.workouts].sort((a, b) => b.date.localeCompare(a.date));
  return h(
    "section",
    { class: "history" },
    workouts.length === 0
      ? h("p", { class: "empty" }, "No workouts yet.")
      : h("ul", { class: "exercise-list" }, workouts.map((w) =>
          h("li", {}, h("button", { type: "button", onclick: () => ctx.go("history", w.id) },
            h("span", {}, w.date), h("span", { class: "label" }, ` · ${exerciseList(w)} · ${w.sets.length} ${w.sets.length === 1 ? "set" : "sets"}`))))),
    backup(ctx),
  );
}
