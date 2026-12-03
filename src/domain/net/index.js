/*
 * src/domain/net/index.js — host normalisation entry point (R-11)
 *
 * Pure functions only. Anything that needs to read storage or call a browser
 * API belongs to src/app/**, not here.
 */
export { hostOf, stripWww, registrableDomain } from './host.js';
