import { describe, it, expect } from 'vitest';
import { DEFAULT_PROMPTS, STYLE_RULES } from '../lib/prompts';

/** Action ids the rest of the codebase dispatches (context menus + shortcut). */
const ALL_ACTIONS = [
  'fix_grammar',
  'improve',
  'shorten',
  'formal',
  'casual',
  'synonyms',
  'antonyms',
  'translate_en',
  'translate_es',
];

/** Actions that must carry the anti "AI-sounding" style rules. */
const STYLED_ACTIONS = ['fix_grammar', 'improve', 'translate_en'];

describe('DEFAULT_PROMPTS', () => {
  it('has a prompt for every dispatched action', () => {
    for (const action of ALL_ACTIONS) {
      expect(DEFAULT_PROMPTS[action], `missing prompt for ${action}`).toBeTruthy();
    }
  });

  it('every prompt contains the {{text}} placeholder', () => {
    for (const [action, prompt] of Object.entries(DEFAULT_PROMPTS)) {
      expect(prompt, `no {{text}} in ${action}`).toContain('{{text}}');
    }
  });

  it('every prompt asks for a JSON array (parseSuggestions contract)', () => {
    for (const [action, prompt] of Object.entries(DEFAULT_PROMPTS)) {
      expect(prompt.toLowerCase(), `no JSON-array instruction in ${action}`).toContain('json array');
    }
  });

  it('injects STYLE_RULES into fix_grammar, improve and translate_en', () => {
    for (const action of STYLED_ACTIONS) {
      expect(DEFAULT_PROMPTS[action], `STYLE_RULES missing in ${action}`).toContain(STYLE_RULES);
    }
  });

  it('does not inject STYLE_RULES into word-level actions', () => {
    expect(DEFAULT_PROMPTS.synonyms).not.toContain(STYLE_RULES);
    expect(DEFAULT_PROMPTS.antonyms).not.toContain(STYLE_RULES);
  });
});

describe('STYLE_RULES', () => {
  it('does not itself contain an em-dash (rule 1 forbids them)', () => {
    // The rule statement mentions the character; strip that one mention first.
    const withoutRuleMention = STYLE_RULES.replace('em-dashes (—)', '');
    expect(withoutRuleMention).not.toContain('—');
  });
});
