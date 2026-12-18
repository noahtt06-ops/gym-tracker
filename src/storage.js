// localStorage glue. `store` is any object with getItem/setItem (localStorage in the browser, a fake in tests).
import { emptyData, parseData } from "./data.js";

export const STORAGE_KEY = "gym-tracker:data";

export function load(store, now) {
  const raw = store.getItem(STORAGE_KEY);
  if (raw === null) return { data: emptyData(), warning: null };

  const parsed = parseData(raw);
  if (parsed.ok) return { data: parsed.data, warning: null };

  // Never write to the main key here: the unreadable text stays where it is.
  const backupKey = "gym-tracker:corrupt-" + now.toISOString();
  try {
    store.setItem(backupKey, raw);
  } catch {
    return {
      data: emptyData(),
      warning: `Saved data could not be read (${parsed.error}) and a backup could not be made. Starting empty.`,
    };
  }
  return {
    data: emptyData(),
    warning: `Saved data could not be read (${parsed.error}). A copy was kept under "${backupKey}". Starting empty.`,
  };
}

export function save(store, data) {
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(data));
    return { ok: true };
  } catch (error) {
    const reason = error instanceof Error && error.message ? error.message : "unknown error";
    return { ok: false, error: `Could not save: ${reason}` };
  }
}

export async function requestPersist() {
  try {
    if (typeof navigator !== "undefined" && navigator.storage && navigator.storage.persist) {
      return Boolean(await navigator.storage.persist());
    }
  } catch {
    // fall through
  }
  return false;
}
