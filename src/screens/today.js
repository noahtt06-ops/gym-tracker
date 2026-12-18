// Today screen: log sets, see last time, edit sets inline.
import { h } from "../dom.js";
import { addSet, deleteSet, findWorkoutByDate, updateSet } from "../data.js";
import { cleanName, formatWeight, nameKey, validateSet } from "../rules.js";
import { exerciseNames, isRecordSet, lastSession, prefill } from "../stats.js";

// addSet asks for the set id first, then (only for a new day) the workout id.
function idMaker() {
  const prefixes = ["s", "w"];
  return () => `${prefixes.shift() ?? "x"}-${crypto.randomUUID()}`;
}

// UI state that survives re-renders (not stored).
let editingSetId = null;
let draftNames = []; // exercises added today with no set logged yet

const formatSet = (set) => `${formatWeight(set.weightKg)}×${set.reps}`;
const formatSetLong = (set) => `${formatWeight(set.weightKg)}${set.weightKg === 0 ? "" : " kg"} × ${set.reps}`;
const sameName = (a, b) => nameKey(cleanName(a)) === nameKey(cleanName(b));

function dateHeading(date) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
}

// Weight and reps fields plus an error line; `onChange` gets the validateSet result on every edit.
function numberFields(weightText, repsText, onChange) {
  const weight = h("input", {
    class: "num", type: "text", inputmode: "decimal", autocomplete: "off",
    "aria-label": "Weight in kg", value: weightText,
  });
  const reps = h("input", {
    class: "num", type: "text", inputmode: "numeric", autocomplete: "off",
    "aria-label": "Reps", value: repsText,
  });
  const error = h("p", { class: "field-error", role: "status" });
  const update = () => {
    const result = validateSet(weight.value, reps.value);
    const untouched = weight.value === "" && reps.value === "";
    error.textContent = result.ok || untouched ? "" : result.error;
    onChange(result);
  };
  weight.addEventListener("input", update);
  reps.addEventListener("input", update);
  return { weight, reps, error, update };
}

function setRow(ctx, number, set) {
  if (set.id === editingSetId) return editorRow(ctx, number, set);
  return h(
    "li",
    {},
    h(
      "button",
      {
        type: "button", class: "set-row",
        "aria-label": `Edit set ${number}: ${formatSetLong(set)}`,
        onclick: () => {
          editingSetId = set.id;
          ctx.go(ctx.tab, ctx.detail);
        },
      },
      h("span", { class: "set-no" }, number),
      h("span", { class: "set-value" }, formatSetLong(set)),
      isRecordSet(ctx.data, set.id) && h("span", { class: "pr" }, "PR"),
    ),
  );
}

function editorRow(ctx, number, set) {
  const save = h("button", { type: "button", class: "primary" }, "Save");
  const fields = numberFields(String(set.weightKg), String(set.reps), (result) => {
    save.disabled = !result.ok;
  });
  save.addEventListener("click", () => {
    const result = validateSet(fields.weight.value, fields.reps.value);
    if (!result.ok) return;
    const previous = editingSetId;
    editingSetId = null;
    if (!ctx.commit(updateSet(ctx.data, set.id, result.weightKg, result.reps))) editingSetId = previous;
  });
  return h(
    "li",
    { class: "editor" },
    h("div", { class: "row" }, h("span", { class: "set-no" }, number), fields.weight, h("span", { class: "x" }, "×"), fields.reps),
    fields.error,
    h(
      "div", { class: "row actions" },
      save,
      h("button", { type: "button", onclick: () => { editingSetId = null; ctx.go(ctx.tab, ctx.detail); } }, "Cancel"),
      h("button", {
        type: "button", class: "danger",
        onclick: () => {
          editingSetId = null;
          ctx.commit(deleteSet(ctx.data, set.id));
        },
      }, "Delete"),
    ),
  );
}

// Reusable set list + inline editor for one workout. `extras.entry(name)` adds a row under each
// exercise's sets; `extras.drafts` lists exercise names to show with no sets yet.
export function workoutEditor(ctx, workout, extras = {}) {
  const groups = [];
  const groupFor = (name) => {
    let group = groups.find((g) => sameName(g.name, name));
    if (!group) {
      group = { name, sets: [] };
      groups.push(group);
    }
    return group;
  };
  for (const set of workout ? workout.sets : []) groupFor(set.exercise).sets.push(set);
  for (const name of extras.drafts ?? []) groupFor(name);
  return h(
    "div",
    { class: "workout" },
    groups.map(({ name, sets }) =>
      h(
        "section",
        { class: "exercise" },
        h("h2", {}, name),
        sets.length > 0 && h("ol", { class: "sets" }, sets.map((set, i) => setRow(ctx, i + 1, set))),
        extras.entry && extras.entry(name),
      ),
    ),
  );
}

function entryRow(ctx, name) {
  const filled = prefill(ctx.data, ctx.today, name);
  const log = h("button", { type: "button", class: "primary log" }, "Log");
  const fields = numberFields(filled ? String(filled.weightKg) : "", filled ? String(filled.reps) : "", (result) => {
    log.disabled = !result.ok;
  });
  fields.update();

  log.addEventListener("click", () => {
    const result = validateSet(fields.weight.value, fields.reps.value);
    if (!result.ok) return;
    const { data } = addSet(ctx.data, ctx.today, name, result.weightKg, result.reps, idMaker());
    if (ctx.commit(data)) draftNames = draftNames.filter((d) => !sameName(d, name));
  });

  const previous = lastSession(ctx.data, name, ctx.today);
  return h(
    "div",
    { class: "entry" },
    h("div", { class: "row" }, fields.weight, h("span", { class: "x" }, "×"), fields.reps, log),
    fields.error,
    h("p", { class: "last" }, previous ? `Last time: ${previous.sets.map(formatSet).join(", ")}` : "No earlier session"),
  );
}

function addExercise(ctx) {
  const input = h("input", {
    type: "text", list: "exercise-names", placeholder: "Exercise name", autocomplete: "off",
    "aria-label": "Exercise name",
  });
  const datalist = h("datalist", { id: "exercise-names" }, exerciseNames(ctx.data).map((n) => h("option", { value: n })));
  const add = () => {
    const name = cleanName(input.value);
    if (!name) return;
    const known = exerciseNames(ctx.data).find((n) => sameName(n, name));
    const today = findWorkoutByDate(ctx.data, ctx.today);
    const shown = [...(today ? today.sets.map((s) => s.exercise) : []), ...draftNames].some((n) => sameName(n, name));
    if (!shown) draftNames = [...draftNames, known ?? name];
    ctx.go("today");
  };
  return h(
    "form",
    { class: "add-exercise", onsubmit: (event) => { event.preventDefault(); add(); } },
    input,
    datalist,
    h("button", { type: "submit" }, "Add exercise"),
  );
}

export function render(ctx) {
  const workout = findWorkoutByDate(ctx.data, ctx.today);
  const hasContent = (workout && workout.sets.length > 0) || draftNames.length > 0;
  return h(
    "section",
    { class: "today" },
    h("p", { class: "date" }, dateHeading(ctx.today)),
    workoutEditor(ctx, workout, { drafts: draftNames, entry: (name) => entryRow(ctx, name) }),
    !hasContent && h("p", { class: "empty" }, "Nothing logged yet today. Add an exercise to start."),
    addExercise(ctx),
  );
}
