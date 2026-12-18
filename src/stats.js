// Pure statistics over the stored document. No DOM, no storage.
// Workouts are sorted by date wherever order matters; set order within a workout is the order logged.
import { cleanName, estimatedMax, nameKey } from "./rules.js";
import { findWorkoutByDate } from "./data.js";

const keyOf = (name) => nameKey(cleanName(name));

// Workouts oldest first (stable for equal dates).
function chronological(data) {
  return data.workouts
    .map((workout, index) => ({ workout, index }))
    .sort((a, b) => (a.workout.date < b.workout.date ? -1 : a.workout.date > b.workout.date ? 1 : a.index - b.index))
    .map((entry) => entry.workout);
}

// Every set of one exercise, oldest first, with its workout.
function setsOf(data, name) {
  const key = keyOf(name);
  const out = [];
  for (const workout of chronological(data)) {
    for (const set of workout.sets) {
      if (keyOf(set.exercise) === key) out.push({ set, workout });
    }
  }
  return out;
}

export function exerciseNames(data) {
  const latest = new Map();
  const display = new Map();
  chronological(data).forEach((workout, order) => {
    for (const set of workout.sets) {
      const key = keyOf(set.exercise);
      if (!display.has(key)) display.set(key, set.exercise);
      latest.set(key, order);
    }
  });
  return [...latest.keys()].sort((a, b) => latest.get(b) - latest.get(a)).map((key) => display.get(key));
}

export function sessionsFor(data, name) {
  const key = keyOf(name);
  const sessions = [];
  for (const workout of chronological(data)) {
    const sets = workout.sets.filter((set) => keyOf(set.exercise) === key);
    if (sets.length > 0) sessions.push({ date: workout.date, workoutId: workout.id, sets });
  }
  return sessions.reverse();
}

export function lastSession(data, name, beforeDate) {
  return sessionsFor(data, name).find((session) => session.date < beforeDate) ?? null;
}

export function records(data, name) {
  const entries = setsOf(data, name);
  if (entries.length === 0) return null;
  let best = entries[0];
  let heaviest = entries[0];
  for (const entry of entries) {
    if (estimatedMax(entry.set.weightKg, entry.set.reps) > estimatedMax(best.set.weightKg, best.set.reps)) {
      best = entry;
    }
    if (entry.set.weightKg > heaviest.set.weightKg) heaviest = entry;
  }
  return {
    bestMax: { value: estimatedMax(best.set.weightKg, best.set.reps), set: best.set, date: best.workout.date },
    heaviest: { weightKg: heaviest.set.weightKg, date: heaviest.workout.date },
  };
}

export function isRecordSet(data, setId) {
  for (const workout of data.workouts) {
    const target = workout.sets.find((set) => set.id === setId);
    if (!target) continue;
    const entries = setsOf(data, target.exercise);
    const position = entries.findIndex((entry) => entry.set.id === setId);
    if (position <= 0) return false;
    const value = estimatedMax(target.weightKg, target.reps);
    return entries.slice(0, position).every((entry) => value > estimatedMax(entry.set.weightKg, entry.set.reps));
  }
  return false;
}

export function progressPoints(data, name) {
  return sessionsFor(data, name)
    .reverse()
    .map((session) => ({
      date: session.date,
      value: Math.max(...session.sets.map((set) => estimatedMax(set.weightKg, set.reps))),
    }));
}

export function prefill(data, date, name) {
  const key = keyOf(name);
  const today = findWorkoutByDate(data, date);
  const todaySets = today ? today.sets.filter((set) => keyOf(set.exercise) === key) : [];
  const source = todaySets.length > 0 ? todaySets[todaySets.length - 1] : lastSession(data, name, date)?.sets[0];
  return source ? { weightKg: source.weightKg, reps: source.reps } : null;
}
