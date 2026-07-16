import { isSingleWord } from './text';

/**
 * Context-menu item ids for actions that only make sense on a phrase.
 */
export const PHRASE_ITEMS = ['ai-fix-grammar', 'ai-improve', 'ai-shorten', 'ai-formal', 'ai-casual'];

/**
 * Context-menu item ids for actions that only make sense on a single word.
 */
export const WORD_ITEMS = ['ai-synonyms', 'ai-antonyms'];

/**
 * Decides which context-menu items are visible for a given selection: a single word
 * shows only synonyms/antonyms, a phrase shows only the rewrite actions. Items not in
 * the map (the translations) are always visible.
 */
export function contextMenuVisibility(selectionText: string): Record<string, boolean> {
  const word = isSingleWord(selectionText);
  return Object.fromEntries([
    ...PHRASE_ITEMS.map((id) => [id, !word]),
    ...WORD_ITEMS.map((id) => [id, word]),
  ]);
}
