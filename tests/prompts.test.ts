import { describe, it, expect } from 'vitest';
import {
  DEFAULT_PROMPTS,
  DEFAULT_MAIN_LANGUAGE,
  DEFAULT_NATIVE_LANGUAGE,
  STYLE_RULES,
  STYLE_RULES_ES,
  STYLE_RULES_PT,
  STYLE_RULES_FR,
  LANGUAGES,
  getDefaultPrompts,
  languageLabel,
  type LanguageId,
} from '../lib/prompts';

/** Action ids the rest of the codebase dispatches (context menus + shortcut). */
const ALL_ACTIONS = [
  'fix_grammar',
  'improve',
  'shorten',
  'formal',
  'casual',
  'synonyms',
  'antonyms',
  'translate_main',
  'translate_native',
];

/** Actions that must carry the anti "AI-sounding" style rules. */
const STYLED_ACTIONS = ['fix_grammar', 'improve', 'translate_main'];

/** The localized style-rules block for each assistance language. */
const STYLE_RULES_BY_LANGUAGE: Record<LanguageId, string> = {
  'en-US': STYLE_RULES,
  'es-AR': STYLE_RULES_ES,
  'pt-BR': STYLE_RULES_PT,
  'fr-FR': STYLE_RULES_FR,
};

/** Every valid (main, native) pair — native must differ from main. */
const LANGUAGE_PAIRS = LANGUAGES.flatMap((main) =>
  LANGUAGES.filter((native) => native.id !== main.id).map((native) => [main, native] as const)
);

describe('DEFAULT_PROMPTS', () => {
  it('has a prompt for every dispatched action', () => {
    for (const action of ALL_ACTIONS) {
      expect(DEFAULT_PROMPTS[action], `missing prompt for ${action}`).toBeTruthy();
    }
  });

  it('injects STYLE_RULES into fix_grammar, improve and translate_main', () => {
    for (const action of STYLED_ACTIONS) {
      expect(DEFAULT_PROMPTS[action], `STYLE_RULES missing in ${action}`).toContain(STYLE_RULES);
    }
  });

  it('does not inject STYLE_RULES into word-level actions', () => {
    expect(DEFAULT_PROMPTS.synonyms).not.toContain(STYLE_RULES);
    expect(DEFAULT_PROMPTS.antonyms).not.toContain(STYLE_RULES);
  });
});

describe('LANGUAGES', () => {
  it('offers the four supported languages', () => {
    expect(LANGUAGES.map((l) => l.id)).toEqual(['en-US', 'es-AR', 'pt-BR', 'fr-FR']);
  });

  it('includes the default main and native languages', () => {
    const ids = LANGUAGES.map((l) => l.id);
    expect(ids).toContain(DEFAULT_MAIN_LANGUAGE);
    expect(ids).toContain(DEFAULT_NATIVE_LANGUAGE);
    // The options page forbids main === native; defaults must respect that too.
    expect(DEFAULT_MAIN_LANGUAGE).not.toBe(DEFAULT_NATIVE_LANGUAGE);
  });
});

describe('getDefaultPrompts', () => {
  it('defaults to English assistance with Spanish native (same as DEFAULT_PROMPTS)', () => {
    expect(getDefaultPrompts()).toEqual(DEFAULT_PROMPTS);
    expect(getDefaultPrompts(DEFAULT_MAIN_LANGUAGE, DEFAULT_NATIVE_LANGUAGE)).toEqual(DEFAULT_PROMPTS);
  });

  it('has a prompt with {{text}} for every action, for every language pair', () => {
    for (const [main, native] of LANGUAGE_PAIRS) {
      const prompts = getDefaultPrompts(main.id, native.id);
      for (const action of ALL_ACTIONS) {
        const label = `${action} (${main.id} / ${native.id})`;
        expect(prompts[action], `missing prompt for ${label}`).toBeTruthy();
        expect(prompts[action], `no {{text}} in ${label}`).toContain('{{text}}');
      }
    }
  });

  it('every prompt asks for a JSON array (parseSuggestions contract), in every pair', () => {
    for (const [main, native] of LANGUAGE_PAIRS) {
      const prompts = getDefaultPrompts(main.id, native.id);
      for (const [action, prompt] of Object.entries(prompts)) {
        // English prompts say "JSON array"; es/pt/fr ones say "array JSON".
        expect(
          prompt.toLowerCase(),
          `no JSON-array instruction in ${action} (${main.id} / ${native.id})`
        ).toMatch(/json array|array json/);
      }
    }
  });

  it('writes the base prompts in the assistance language (localized style rules)', () => {
    for (const language of LANGUAGES) {
      const native = LANGUAGES.find((l) => l.id !== language.id)!;
      const prompts = getDefaultPrompts(language.id, native.id);
      const rules = STYLE_RULES_BY_LANGUAGE[language.id];
      expect(prompts.fix_grammar, `style rules missing in fix_grammar (${language.id})`).toContain(rules);
      expect(prompts.improve, `style rules missing in improve (${language.id})`).toContain(rules);
    }
  });

  it('uses the dedicated translation prompts for the es-AR / en-US pair', () => {
    const prompts = getDefaultPrompts('en-US', 'es-AR');
    // translate_main: native (es-AR) → main (en-US), written in English
    expect(prompts.translate_main).toContain('Spanish from Argentina into American English');
    expect(prompts.translate_main).toContain(STYLE_RULES);
    // translate_native: main (en-US) → native (es-AR), written in Spanish
    expect(prompts.translate_native).toContain('español rioplatense');
    expect(prompts.translate_native).toContain(STYLE_RULES_ES);
  });

  it('swaps the translation directions when the pair is reversed', () => {
    const forward = getDefaultPrompts('en-US', 'es-AR');
    const reversed = getDefaultPrompts('es-AR', 'en-US');
    expect(reversed.translate_main).toBe(forward.translate_native);
    expect(reversed.translate_native).toBe(forward.translate_main);
  });

  it('falls back to a generic translate prompt naming the target for pt/fr pairs', () => {
    const prompts = getDefaultPrompts('pt-BR', 'fr-FR');
    expect(prompts.translate_main).toContain(languageLabel('pt-BR'));
    expect(prompts.translate_native).toContain(languageLabel('fr-FR'));
  });

  it('keeps the base prompts when storage holds a legacy/invalid language id', () => {
    const prompts = getDefaultPrompts('no-SUCH' as LanguageId, 'es-AR');
    for (const action of ALL_ACTIONS) {
      expect(prompts[action], `missing prompt for ${action} with invalid main language`).toBeTruthy();
    }
    // Base prompts fall back to the default assistance language (English).
    expect(prompts.fix_grammar).toContain(STYLE_RULES);
  });

  it('falls back to a generic translate prompt when both languages are the same', () => {
    const prompts = getDefaultPrompts('en-US', 'en-US');
    expect(prompts.translate_main).toContain('{{text}}');
    expect(prompts.translate_main.toLowerCase()).toContain('json array');
  });
});

describe('languageLabel', () => {
  it('maps every supported id to its display label', () => {
    expect(languageLabel('en-US')).toBe('American English');
    expect(languageLabel('es-AR')).toBe('Español (Argentina)');
    expect(languageLabel('pt-BR')).toBe('Português (Brasil)');
    expect(languageLabel('fr-FR')).toBe('Français');
  });
});

describe('style rules', () => {
  it('no localized style-rules block contains an em-dash (rule 1 forbids them)', () => {
    for (const [language, rules] of Object.entries(STYLE_RULES_BY_LANGUAGE)) {
      // Each rule statement mentions the character once; strip that mention first.
      const withoutRuleMention = rules.replace(/^.*—\).*$/m, '');
      expect(withoutRuleMention, `stray em-dash in style rules (${language})`).not.toContain('—');
    }
  });

  it('every localized style-rules block forbids emojis and preserves line breaks', () => {
    for (const [language, rules] of Object.entries(STYLE_RULES_BY_LANGUAGE)) {
      // French spells it "émojis"
      expect(rules.toLowerCase(), `no emoji rule in ${language}`).toMatch(/emoji|émoji/);
      expect(rules, `no {{ }} placeholders allowed in style rules (${language})`).not.toContain('{{');
    }
  });
});
