/**
 * Extracts the JSON array of suggestions from a model reply. The prompts ask for a bare
 * JSON array, but models may wrap it in ```json fences or surrounding prose; if no valid
 * array can be recovered, the cleaned plain text is returned as a single suggestion.
 */
export function parseSuggestions(raw: string): string[] {
  const match = raw.match(/\[[\s\S]*\]/);
  if (match) {
    try {
      const arr = JSON.parse(match[0]);
      if (Array.isArray(arr)) {
        const items = arr.map((s) => String(s).trim()).filter(Boolean);
        if (items.length > 0) return items;
      }
    } catch {
      // fall through to plain-text handling
    }
  }
  const cleaned = raw.replace(/```(?:json)?/g, '').trim();
  if (!cleaned) throw new Error('The API returned an empty response.');
  return [cleaned];
}
