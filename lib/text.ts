/**
 * Returns true when the text is a single word (used to toggle word-level menu items).
 */
export function isSingleWord(text: string): boolean {
  return text.trim().split(/\s+/).length === 1;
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
