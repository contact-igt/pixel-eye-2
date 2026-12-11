/**
 * Safe JSON-LD serialisation. JSON.stringify alone is NOT safe inside an HTML <script> element:
 * a value containing "</script>" or "<!--" would terminate/alter the script. We escape the
 * characters HTML parsers treat specially (< > &) and the JS line separators as \uXXXX, which
 * JSON parsers decode back to the identical string.
 */
export function serializeJsonLd(data) {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

/** Recursively drop undefined/null/empty-string/empty-array/empty-object values. */
export function prune(value) {
  if (Array.isArray(value)) {
    const items = value.map(prune).filter((v) => v !== undefined);
    return items.length ? items : undefined;
  }
  if (value && typeof value === "object") {
    const entries = Object.entries(value)
      .map(([k, v]) => [k, prune(v)])
      .filter(([, v]) => v !== undefined);
    return entries.length ? Object.fromEntries(entries) : undefined;
  }
  if (value === null || value === undefined) return undefined;
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed ? trimmed : undefined;
  }
  return value;
}

export function toGraph(nodes) {
  const clean = nodes.map(prune).filter(Boolean);
  if (!clean.length) return undefined;
  return { "@context": "https://schema.org", "@graph": clean };
}
