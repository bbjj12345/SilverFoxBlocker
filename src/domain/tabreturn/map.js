/*
 * src/domain/tabreturn/map.js — the "which tab opened which" bookkeeping rules
 *
 * The map itself lives in src/app/tabreturn/store.js (memory + storage.session).
 * Here we only answer three questions, so that both the writer and the reader
 * agree on what counts as an entry:
 *
 *   shouldRemember(newId, srcId)  is this pair worth recording at all?
 *   overflowKeys(keys, max)       which keys to drop once the table is too big
 *   sourceOf(map, tabId)          the recorded origin, or null
 *
 * The "null" from sourceOf is load-bearing: callers use it to distinguish
 *   "no entry" (close the popup, let the browser decide) from "entry is 0"
 *   (a real tab id). Returning 0/undefined conflated those two in an earlier
 *   version, which made the popup close without activating anything.
 */

/** Keep at most this many pairs. Normal use consumes one entry per click. */
export const MAX_RETURN_ENTRIES = 20;

/** Only numeric ids, and never a self-reference (new page == origin page). */
export function shouldRemember(newTabId, srcTabId) {
  return typeof newTabId === 'number'
    && typeof srcTabId === 'number'
    && newTabId !== srcTabId;
}

/**
 * Keys to delete, oldest first. `keys` must be in insertion order (Object.keys
 * of a plain object preserves it for string integer keys, which tab ids are).
 */
export function overflowKeys(keys, max) {
  const cap = (typeof max === 'number' && max >= 0) ? max : MAX_RETURN_ENTRIES;
  const excess = (keys ? keys.length : 0) - cap;
  return excess > 0 ? keys.slice(0, excess) : [];
}

/** Recorded origin tab id, or null when there is no usable entry. */
export function sourceOf(map, tabId) {
  if (!map) return null;
  const v = map[String(tabId)];
  return typeof v === 'number' ? v : null;
}
