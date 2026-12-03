/*
 * src/domain/net/host.js — host normalisation shared by every domain
 *
 * Three questions, nothing else. No host APIs, no state, safe to run in Node.
 *
 *   hostOf(url)              lowercase hostname, '' when the URL cannot be parsed
 *   stripWww(host)           drop one leading "www."
 *   registrableDomain(host)  eTLD+1 approximation (for ICP / RDAP lookups)
 *
 * Why these three live together: the same normalisation used to be written in
 *   three places in background.js — parseHost (new URL), WWW_RE (bare regex used
 *   directly at one call site) and _regDomain (which did its own stripping).
 *   Because the pieces were separate, a caller could take one and forget the
 *   other: the ICP path once queried "www.example.com" instead of the
 *   registrable domain, which the registry answers with "no record" — a silent
 *   false negative rather than an error.
 *
 * The suffix table is data, but it is tiny and bounded (see the comment on
 *   SECOND_LEVEL_SUFFIXES); it is kept here so that the algorithm and its
 *   inputs cannot drift apart.
 */

/** Lowercase hostname; '' means "could not determine" and callers must be conservative. */
export function hostOf(url) {
  try { return new URL(String(url)).hostname.toLowerCase(); } catch (e) { return ''; }
}

/** Drop exactly one leading "www." (not "www2.", not internal occurrences). */
export function stripWww(host) {
  return String(host || '').replace(/^www\./, '');
}

/*
 * Second-level public suffixes we are likely to meet in the wild. Deliberately
 * a short allowlist rather than a full PSL: the cost of being wrong here is a
 * lookup on a slightly-too-specific domain (which still resolves), never a
 * security decision. Anything not listed falls back to "last two labels".
 */
const SECOND_LEVEL_SUFFIXES = [
  'com.cn', 'net.cn', 'org.cn', 'gov.cn', 'edu.cn',
  'co.uk', 'com.au', 'com.tw', 'co.jp'
];

/**
 * eTLD+1 approximation: "a.b.example.co.uk" -> "example.co.uk".
 * Empty input returns ''. IP literals and unknown suffixes fall back to the
 * last two labels, which is what the previous inline implementation did.
 */
export function registrableDomain(host) {
  if (!host) return '';
  const h = stripWww(String(host).toLowerCase());
  const parts = h.split('.');
  if (parts.length <= 2) return h;
  if (parts.length >= 3 && SECOND_LEVEL_SUFFIXES.indexOf(parts.slice(-2).join('.')) !== -1) {
    return parts.slice(-3).join('.');
  }
  return parts.slice(-2).join('.');
}
