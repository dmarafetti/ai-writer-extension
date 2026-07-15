/**
 * Returns true when the text is a single word (used to toggle word-level menu items).
 */
export function isSingleWord(text: string): boolean {
  return text.trim().split(/\s+/).length === 1;
}

/**
 * Escapes text for safe interpolation into HTML markup.
 */
export function escapeHtml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/**
 * Escapes text for safe use inside an HTML attribute value.
 */
export function escapeAttr(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Keeps an overlay position inside the given viewport, leaving room for the panel
 * (400px wide, ~320px tall) and a 10px margin.
 */
export function clampPosition(
  top: number,
  left: number,
  viewportWidth: number,
  viewportHeight: number
): { top: number; left: number } {
  return {
    top: Math.max(Math.min(top, viewportHeight - 320), 10),
    left: Math.max(Math.min(left, viewportWidth - 400), 10),
  };
}
