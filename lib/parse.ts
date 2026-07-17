/**
 * Finds and parses the first valid JSON array in the text, scanning with bracket
 * balancing that is aware of string literals (a "]" inside a suggestion string or
 * trailing prose like "[1]" must not break extraction).
 */
function extractJsonArray(raw: string): unknown[] | null {
  for (let start = raw.indexOf('['); start !== -1; start = raw.indexOf('[', start + 1)) {
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = start; i < raw.length; i++) {
      const ch = raw[i];
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = inString;
      } else if (ch === '"') {
        inString = !inString;
      } else if (!inString) {
        if (ch === '[') depth++;
        else if (ch === ']' && --depth === 0) {
          try {
            const arr = JSON.parse(raw.slice(start, i + 1));
            if (Array.isArray(arr)) return arr;
          } catch {
            // not valid JSON from this "[" — try the next candidate
          }
          break;
        }
      }
    }
  }
  return null;
}

/**
 * Extracts the JSON array of suggestions from a model reply. The prompts ask for a bare
 * JSON array, but models may wrap it in ```json fences or surrounding prose; if no valid
 * array can be recovered, the cleaned plain text is returned as a single suggestion.
 */
export function parseSuggestions(raw: string): string[] {
  const arr = extractJsonArray(raw);
  if (arr) {
    const items = arr.map((s) => String(s).trim()).filter(Boolean);
    if (items.length > 0) return items;
  }
  const cleaned = raw.replace(/```(?:json)?/g, '').trim();
  if (!cleaned) throw new Error('The API returned an empty response.');
  return [cleaned];
}
