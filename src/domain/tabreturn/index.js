/*
 * src/domain/tabreturn/index.js — return-to-origin rules entry point (R-11)
 *
 * Pure rules only: what to record, what to evict, how to read an entry.
 * The table and its persistence are in src/app/tabreturn/store.js; the
 * "close this tab and go back" choreography is in close-return.js.
 */
export { MAX_RETURN_ENTRIES, shouldRemember, overflowKeys, sourceOf } from './map.js';
