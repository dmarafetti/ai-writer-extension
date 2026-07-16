import { describe, it, expect } from 'vitest';
import { contextMenuVisibility, PHRASE_ITEMS, WORD_ITEMS } from '../lib/menus';

describe('contextMenuVisibility', () => {
  describe('rule 1: a single word shows only synonyms and antonyms', () => {
    it.each(['hola', '  hola  ', 'hola!', 'well-known', 'extraordinario'])(
      'word %j → word items visible, phrase items hidden',
      (word) => {
        const visibility = contextMenuVisibility(word);
        for (const id of WORD_ITEMS) {
          expect(visibility[id], `${id} should be visible for a word`).toBe(true);
        }
        for (const id of PHRASE_ITEMS) {
          expect(visibility[id], `${id} should be hidden for a word`).toBe(false);
        }
      }
    );
  });

  describe('rule 2: a phrase hides synonyms and antonyms', () => {
    it.each([
      'hola che',
      'dos palabras',
      'una frase un poco más larga para reescribir',
      'multi\nline selection',
      'spaced   out   words',
    ])('phrase %j → phrase items visible, word items hidden', (phrase) => {
      const visibility = contextMenuVisibility(phrase);
      for (const id of PHRASE_ITEMS) {
        expect(visibility[id], `${id} should be visible for a phrase`).toBe(true);
      }
      for (const id of WORD_ITEMS) {
        expect(visibility[id], `${id} should be hidden for a phrase`).toBe(false);
      }
    });
  });

  it('covers every toggleable menu item and nothing else', () => {
    const visibility = contextMenuVisibility('anything');
    expect(Object.keys(visibility).sort()).toEqual([...PHRASE_ITEMS, ...WORD_ITEMS].sort());
  });

  it('word and phrase items are never visible at the same time', () => {
    for (const selection of ['palabra', 'una frase']) {
      const visibility = contextMenuVisibility(selection);
      const wordVisible = WORD_ITEMS.some((id) => visibility[id]);
      const phraseVisible = PHRASE_ITEMS.some((id) => visibility[id]);
      expect(wordVisible && phraseVisible).toBe(false);
      expect(wordVisible || phraseVisible).toBe(true);
    }
  });
});
