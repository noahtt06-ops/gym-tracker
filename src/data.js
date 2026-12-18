// Pure stored-document logic: parse, validate and immutable edits. No DOM, no storage.
import { cleanName, nameKey } from "./rules.js";

/**
 * @typedef {{ id: string, exercise: string, weightKg: number, reps: number }} Set
 * @typedef {{ id: string, date: string, sets: Set[] }} Workout
 * @typedef {{ version: 1, workouts: Workout[] }} Data
 */

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function emptyData() {
  return { version: 1, workouts: [] };
}

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim() !== "";
}

function isRealDate(value) {
  const match = DATE_PATTERN.exec(value);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
}

// Returns an error string, or null when the set is valid.
function setError(set, where) {
  if (typeof set !== "object" || set === null || Array.isArray(set)) {
    return `${where} must be an object`;
  }
  if (!isNonEmptyString(set.id)) return `${where}: id must be a non-empty string`;
  if (!isNonEmptyString(set.exercise)) {
    return `${where}: exercise must be a non-empty string`;
  }
  if (typeof set.weightKg !== "number" || !(set.weightKg >= 0 && set.weightKg <= 1000)) {
    return `${where}: weightKg must be a number from 0 to 1000`;
  }
  if (!Number.isInteger(set.reps) || set.reps < 1 || set.reps > 100) {
    return `${where}: reps must be a whole number from 1 to 100`;
  }
  return null;
}

function workoutError(workout, where) {
  if (typeof workout !== "object" || workout === null || Array.isArray(workout)) {
    return `${where} must be an object`;
  }
  if (!isNonEmptyString(workout.id)) return `${where}: id must be a non-empty string`;
  if (typeof workout.date !== "string" || !isRealDate(workout.date)) {
    return `${where}: date must be a real date as YYYY-MM-DD`;
  }
  if (!Array.isArray(workout.sets)) return `${where}: sets must be a list`;
  for (let i = 0; i < workout.sets.length; i++) {
    const error = setError(workout.sets[i], `${where}, set ${i + 1}`);
    if (error) return error;
  }
  return null;
}

export function parseData(text) {
  let value;
  try {
    value = JSON.parse(text);
  } catch {
    return { ok: false, error: "The data is not valid JSON." };
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return { ok: false, error: "The data must be an object." };
  }
  if (value.version !== 1) {
    return { ok: false, error: `Unsupported data version: ${String(value.version)}.` };
  }
  if (!Array.isArray(value.workouts)) {
    return { ok: false, error: "workouts must be a list." };
  }
  for (let i = 0; i < value.workouts.length; i++) {
    const error = workoutError(value.workouts[i], `Workout ${i + 1}`);
    if (error) return { ok: false, error };
  }
  return { ok: true, data: value };
}

export function findWorkoutByDate(data, date) {
  return data.workouts.find((workout) => workout.date === date);
}

function storedSpelling(data, exercise) {
  const key = nameKey(cleanName(exercise));
  for (const workout of data.workouts) {
    for (const set of workout.sets) {
      if (nameKey(cleanName(set.exercise)) === key) return set.exercise;
    }
  }
  return cleanName(exercise);
}

export function addSet(data, date, exercise, weightKg, reps, newId) {
  const setId = newId();
  const set = { id: setId, exercise: storedSpelling(data, exercise), weightKg, reps };
  const existing = findWorkoutByDate(data, date);
  const workouts = existing
    ? data.workouts.map((w) => (w === existing ? { ...w, sets: [...w.sets, set] } : w))
    : [...data.workouts, { id: newId(), date, sets: [set] }];
  return { data: { ...data, workouts }, setId };
}

export function updateSet(data, setId, weightKg, reps) {
  const workouts = data.workouts.map((w) => ({
    ...w,
    sets: w.sets.map((s) => (s.id === setId ? { ...s, weightKg, reps } : s)),
  }));
  return { ...data, workouts };
}

export function deleteSet(data, setId) {
  const workouts = data.workouts
    .map((w) => ({ ...w, sets: w.sets.filter((s) => s.id !== setId) }))
    .filter((w) => w.sets.length > 0);
  return { ...data, workouts };
}

export function deleteWorkout(data, workoutId) {
  return { ...data, workouts: data.workouts.filter((w) => w.id !== workoutId) };
}
