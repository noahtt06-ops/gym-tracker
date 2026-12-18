// Pure input and calculation rules. No DOM, no storage.

const WEIGHT_PATTERN = /^\d+(?:[.,]\d{1,2})?$/;
const REPS_PATTERN = /^\d+$/;

export function parseWeight(text) {
  const trimmed = String(text).trim();
  if (!WEIGHT_PATTERN.test(trimmed)) return null;
  const value = Number(trimmed.replace(",", "."));
  return value >= 0 && value <= 1000 ? value : null;
}

export function parseReps(text) {
  const trimmed = String(text).trim();
  if (!REPS_PATTERN.test(trimmed)) return null;
  const value = Number(trimmed);
  return value >= 1 && value <= 100 ? value : null;
}

export function validateSet(weightText, repsText) {
  const weightKg = parseWeight(weightText);
  if (weightKg === null) {
    return { ok: false, error: "Weight must be 0 to 1000 kg, up to two decimals." };
  }
  const reps = parseReps(repsText);
  if (reps === null) {
    return { ok: false, error: "Reps must be a whole number from 1 to 100." };
  }
  return { ok: true, weightKg, reps };
}

// Epley estimate of the one-rep max; exactly the weight for a single rep.
export function estimatedMax(weightKg, reps) {
  return reps === 1 ? weightKg : weightKg * (1 + reps / 30);
}

export function nameKey(name) {
  return name.trim().toLowerCase();
}

export function cleanName(name) {
  return name.trim().replace(/\s+/g, " ");
}

export function localDate(d) {
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${month}-${day}`;
}

export function formatWeight(weightKg) {
  return weightKg === 0 ? "BW" : String(weightKg);
}

export function formatMax(value) {
  return value.toFixed(1);
}
