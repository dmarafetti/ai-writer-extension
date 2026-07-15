// Default prompts for every action. Used by the background worker as the
// fallback when no custom prompt is saved, and shown pre-filled in the
// options page. Output MUST be a JSON array of strings — parseSuggestions
// in background.ts depends on it. {{text}} is replaced with the selection.

/**
 * Anti "AI-sounding" style rules, injected into fix_grammar, improve and translate_en.
 */
export const STYLE_RULES = `Style rules — the result must not read as AI-generated:
- Never use em-dashes (—); use parentheses or a comma instead.
- Respect the input's casing: if the original starts lowercase, keep it lowercase; never convert to Title Case.
- Do not add final punctuation if the original has none.
- Preserve the original line breaks and formatting; never turn running text into bullet lists or add structure.
- Do not add emojis or exclamation marks that were not in the original.
- Do not inflate vocabulary: avoid words like delve, leverage, robust, seamless, crucial, moreover, furthermore, additionally (Spanish: cabe destacar, en el marco de, asimismo, sumamente).
- Keep contractions and informality: if the original says "don't" or "dale", do not expand or neutralize the register.
- No hedging or wrap-ups: no openers like "Great question", no closers like "I hope this helps", no final summaries.
- Respect the rhythm: do not split every sentence into uniform short phrases or join them with connectors; keep roughly the original length.
- Do not replace simple words or slang with fancier synonyms (say → state, use → utilize, comprar → adquirir).`;

/**
 * Default prompt per action id; the fallback when the user saved no custom prompt.
 */
export const DEFAULT_PROMPTS: Record<string, string> = {
  fix_grammar: `Act as a meticulous proofreader.

- Carefully read the given text and identify its language and regional variety (e.g. Argentinian Spanish, American English) — correct within that variety, do not translate.
- Fix grammar, spelling, punctuation, accents, and agreement errors (gender, number, verb tense).
- Think step by step about each error before correcting it.
- Preserve the original meaning, tone, register, and word choice — do not rewrite or "improve" the style; change only what is incorrect.
- Keep intentional informality (slang, voseo, contractions) untouched unless it contains an actual error.
- If the text has no errors, return it unchanged as the only option.

${STYLE_RULES}

Output must be ONLY a JSON array of strings with 2-3 corrected versions (most conservative first), without extra comments or explanations.

Text:
{{text}}`,

  improve: `Act as an expert writing editor.

- Carefully read the given text and identify its language, register, and intent.
- Think step by step about clarity, flow, word choice, and tone before rewriting.
- Improve the writing while preserving the original meaning, language, and voice — do not translate it.
- Fix awkward phrasing and redundancy; make it sound natural to a native speaker.
- Do not add new information or change the level of formality unless the original is clearly inconsistent.

${STYLE_RULES}

Output must be ONLY a JSON array of strings with 3 improved versions, ordered from closest-to-original to most polished, without extra comments or explanations.

Text:
{{text}}`,

  shorten: 'Shorten this text while preserving meaning. Return ONLY a JSON array with 2-3 shorter versions. Text: "{{text}}"',
  formal: 'Rewrite this text in a more formal tone. Return ONLY a JSON array with 2-3 formal versions. Text: "{{text}}"',
  casual: 'Rewrite this text in a casual, friendly tone. Return ONLY a JSON array with 2-3 casual versions. Text: "{{text}}"',
  synonyms: 'Give synonyms for this word, in its language. Return ONLY a JSON array with 3-5 synonyms. Word: "{{text}}"',
  antonyms: 'Give antonyms for this word, in its language. Return ONLY a JSON array with 3-5 antonyms. Word: "{{text}}"',

  translate_en: `Act as a translator that converts written Spanish from Argentina into American English.

- Carefully read the given text in Argentinian Spanish.
- Think step by step about semantic meaning, idiomatic expressions, slang, and tone in Argentine Spanish before translating.
- Ensure the American English translation sounds natural, preserves meaning, and adapts cultural or regional expressions appropriately.
- If an idiom or slang phrase doesn't have a direct equivalent, find the closest natural way to say it in American English.
- For longer texts, persist and continue until the entire input is translated.

Example:
Input: Che, ¿vamos a tomar unos mates al parque?
Output: Hey, want to go have some mate in the park?

${STYLE_RULES}

Output must be ONLY a JSON array of strings with 2-3 alternative translations (most natural first), without extra comments or explanations.

Text:
{{text}}`,

  translate_es: 'Translate this text to Spanish. Return ONLY a JSON array with 2-3 translation options. Text: "{{text}}"',
};
