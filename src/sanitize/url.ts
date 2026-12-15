/** URL schemes allowed in `href`. Everything else is treated as unsafe. */
const SAFE_URL_SCHEME = /^(?:https?|mailto|tel):/i;

/**
 * Neutralise dangerous URL schemes (`javascript:`, `data:`, `vbscript:`, …) in an
 * href, returning `#` when the scheme is not allow-listed. Relative URLs and
 * anchors (no scheme) pass through unchanged.
 *
 * Defence-in-depth only — it does not decode HTML entities, so it is NOT a
 * substitute for sanitising untrusted rich-text output (see the Security section
 * of the README).
 */
export function sanitizeUrl(raw: string): string {
  // Browsers ignore ASCII control chars/whitespace when parsing a scheme.
  const cleaned = raw.replace(/[\u0000-\u0020]/g, '');
  if (/^[a-z][a-z0-9+.-]*:/i.test(cleaned) && !SAFE_URL_SCHEME.test(cleaned)) {
    return '#';
  }
  return raw;
}
