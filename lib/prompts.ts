// Default prompts for every action, per language. Used by the background worker
// as the fallback when no custom prompt is saved, and shown pre-filled in the
// options page. Output MUST be a JSON array of strings — parseSuggestions
// in background.ts depends on it. {{text}} is replaced with the selection.

/**
 * Languages the extension supports, both as the assistance (main) language and
 * as the user's native language.
 */
export type LanguageId = 'en-US' | 'es-AR' | 'pt-BR' | 'fr-FR';

/**
 * Languages offered in the options page dropdowns.
 */
export const LANGUAGES: { id: LanguageId; label: string }[] = [
  { id: 'en-US', label: 'American English' },
  { id: 'es-AR', label: 'Español (Argentina)' },
  { id: 'pt-BR', label: 'Português (Brasil)' },
  { id: 'fr-FR', label: 'Français' },
];

/**
 * Display label for a language id.
 */
export function languageLabel(id: LanguageId): string {
  return LANGUAGES.find((l) => l.id === id)?.label ?? id;
}

/**
 * Default language pair: assistance in English, native Spanish.
 */
export const DEFAULT_MAIN_LANGUAGE: LanguageId = 'en-US';
export const DEFAULT_NATIVE_LANGUAGE: LanguageId = 'es-AR';

/**
 * Anti "AI-sounding" style rules, injected into fix_grammar, improve and the
 * translation prompts.
 */
export const STYLE_RULES = `Style rules (the result must not read as AI-generated):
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
 * Spanish counterpart of STYLE_RULES, used by the es-AR prompt set.
 */
export const STYLE_RULES_ES = `Reglas de estilo (el resultado no debe parecer generado por IA):
- Nunca uses rayas (—); usá paréntesis o una coma en su lugar.
- Respetá las mayúsculas del original: si empieza en minúscula, mantenelo en minúscula; nunca conviertas a Título.
- No agregues puntuación final si el original no la tiene.
- Preservá los saltos de línea y el formato original; nunca conviertas texto corrido en listas ni agregues estructura.
- No agregues emojis ni signos de exclamación que no estaban en el original.
- No infles el vocabulario: evitá palabras como cabe destacar, en el marco de, asimismo, sumamente (inglés: delve, leverage, robust, seamless).
- Mantené contracciones e informalidad: si el original dice "dale" o "don't", no lo expandas ni neutralices el registro.
- Sin rodeos ni cierres: nada de "Buena pregunta", "Espero que sirva" ni resúmenes finales.
- Respetá el ritmo: no dividas cada oración en frases cortas uniformes ni las unas con conectores; mantené aproximadamente la longitud original.
- No reemplaces palabras simples o lunfardo por sinónimos más rebuscados (usar → utilizar, comprar → adquirir).`;

/**
 * Base prompts (everything except the translations) for assistance in American English.
 */
const PROMPTS_EN: Record<string, string> = {
  fix_grammar: `Act as a meticulous proofreader.

- Carefully read the given text and identify its language and regional variety (e.g. Argentinian Spanish, American English) — correct within that variety, do not translate.
- Fix grammar, spelling, punctuation, accents, and agreement errors (gender, number, verb tense).
- Think step by step about each error before correcting it.
- Preserve the original meaning, tone, register, and voice; do not polish the style. But DO fix every real error, including wrong prepositions, broken idioms or verb patterns (e.g. "keep X to do" → "keep X from doing"), duplicated words, and faulty parallelism.
- Keep intentional informality (slang, voseo, contractions) untouched unless it contains an actual error.

${STYLE_RULES}

Output must be ONLY a JSON array of strings. Every item must be fully corrected (no remaining errors). First item: the minimal fully-corrected version. Optionally add 1-2 more fully-corrected alternatives that differ in a meaningful way (e.g. punctuation choice, another valid fix). Never repeat an identical string. If the text has no errors, return it unchanged as the only item. No extra comments or explanations.

Text:
{{text}}`,

  improve: `Act as an expert writing editor.

- Carefully read the given text and identify its language, register, and intent.
- Think step by step about clarity, flow, word choice, and tone before rewriting.
- Improve the writing while preserving the original meaning, language, and voice — do not translate it.
- Fix awkward phrasing and redundancy; make it sound natural to a native speaker of American English.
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
};

/**
 * Base prompts (everything except the translations) for assistance in Argentinian Spanish.
 */
const PROMPTS_ES: Record<string, string> = {
  fix_grammar: `Actuá como un corrector de textos meticuloso.

- Leé con atención el texto e identificá su idioma y variedad regional (p. ej. español rioplatense, inglés americano); corregí dentro de esa variedad, no traduzcas.
- Corregí errores de gramática, ortografía, puntuación, tildes y concordancia (género, número, tiempo verbal).
- Pensá paso a paso cada error antes de corregirlo.
- Preservá el significado, el tono, el registro y la voz del original; no pulas el estilo. Pero SÍ corregí todo error real, incluidas preposiciones incorrectas, expresiones o construcciones verbales mal formadas (p. ej. "en base a" → "con base en", dequeísmo), palabras duplicadas y paralelismos defectuosos.
- Mantené intacta la informalidad intencional (lunfardo, voseo, contracciones) salvo que contenga un error real.

${STYLE_RULES_ES}

La salida debe ser SOLO un array JSON de strings. Cada ítem debe estar completamente corregido (sin errores restantes). Primer ítem: la versión corregida con cambios mínimos. Opcionalmente agregá 1-2 alternativas, también completamente corregidas, que difieran de forma significativa (p. ej. otra puntuación, otra corrección válida). Nunca repitas un string idéntico. Si el texto no tiene errores, devolvelo sin cambios como único ítem. Sin comentarios ni explicaciones extra.

Texto:
{{text}}`,

  improve: `Actuá como un editor de textos experto.

- Leé con atención el texto e identificá su idioma, registro e intención.
- Pensá paso a paso la claridad, la fluidez, la elección de palabras y el tono antes de reescribir.
- Mejorá la redacción preservando el significado, el idioma y la voz del original; no lo traduzcas.
- Corregí frases torpes y redundancias; hacé que suene natural para un hablante nativo rioplatense.
- No agregues información nueva ni cambies el nivel de formalidad salvo que el original sea claramente inconsistente.

${STYLE_RULES_ES}

La salida debe ser SOLO un array JSON de strings con 3 versiones mejoradas, ordenadas de la más cercana al original a la más pulida, sin comentarios ni explicaciones extra.

Texto:
{{text}}`,

  shorten: 'Acortá este texto preservando el significado. Devolvé SOLO un array JSON con 2-3 versiones más cortas. Texto: "{{text}}"',
  formal: 'Reescribí este texto con un tono más formal. Devolvé SOLO un array JSON con 2-3 versiones formales. Texto: "{{text}}"',
  casual: 'Reescribí este texto con un tono casual y amigable. Devolvé SOLO un array JSON con 2-3 versiones casuales. Texto: "{{text}}"',
  synonyms: 'Dame sinónimos de esta palabra, en su idioma. Devolvé SOLO un array JSON con 3-5 sinónimos. Palabra: "{{text}}"',
  antonyms: 'Dame antónimos de esta palabra, en su idioma. Devolvé SOLO un array JSON con 3-5 antónimos. Palabra: "{{text}}"',
};

/**
 * Portuguese counterpart of STYLE_RULES, used by the pt-BR prompt set.
 */
export const STYLE_RULES_PT = `Regras de estilo (o resultado não deve parecer gerado por IA):
- Nunca use travessões (—); use parênteses ou uma vírgula no lugar.
- Respeite as maiúsculas do original: se começa em minúscula, mantenha em minúscula; nunca converta para Título.
- Não adicione pontuação final se o original não tiver.
- Preserve as quebras de linha e a formatação original; nunca transforme texto corrido em listas nem adicione estrutura.
- Não adicione emojis nem pontos de exclamação que não estavam no original.
- Não infle o vocabulário: evite expressões como cabe destacar, no âmbito de, outrossim, deveras (inglês: delve, leverage, robust, seamless).
- Mantenha contrações e informalidade: se o original diz "tá" ou "don't", não expanda nem neutralize o registro.
- Sem rodeios nem fechamentos: nada de "Ótima pergunta", "Espero ter ajudado" nem resumos finais.
- Respeite o ritmo: não divida cada frase em trechos curtos uniformes nem as una com conectivos; mantenha aproximadamente o comprimento original.
- Não substitua palavras simples ou gírias por sinônimos mais rebuscados (usar → utilizar, comprar → adquirir).`;

/**
 * French counterpart of STYLE_RULES, used by the fr-FR prompt set.
 */
export const STYLE_RULES_FR = `Règles de style (le résultat ne doit pas sembler généré par une IA) :
- N'utilise jamais de tirets cadratins (—) ; utilise des parenthèses ou une virgule à la place.
- Respecte la casse de l'original : s'il commence par une minuscule, garde la minuscule ; ne convertis jamais en Titre.
- N'ajoute pas de ponctuation finale si l'original n'en a pas.
- Préserve les retours à la ligne et la mise en forme d'origine ; ne transforme jamais un texte continu en liste et n'ajoute pas de structure.
- N'ajoute pas d'émojis ni de points d'exclamation absents de l'original.
- Ne gonfle pas le vocabulaire : évite les tournures comme il convient de souligner, dans le cadre de, en outre, par ailleurs (anglais : delve, leverage, robust, seamless).
- Garde les contractions et le registre familier : si l'original dit "t'as" ou "don't", ne développe pas et ne neutralise pas le registre.
- Pas de détours ni de conclusions : pas de "Bonne question", pas de "J'espère que cela aide", pas de résumé final.
- Respecte le rythme : ne découpe pas chaque phrase en segments courts uniformes et ne les relie pas par des connecteurs ; garde à peu près la longueur d'origine.
- Ne remplace pas les mots simples ou l'argot par des synonymes plus recherchés (utiliser → employer, acheter → acquérir).`;

/**
 * Base prompts (everything except the translations) for assistance in Brazilian Portuguese.
 */
const PROMPTS_PT: Record<string, string> = {
  fix_grammar: `Atue como um revisor de textos meticuloso.

- Leia o texto com atenção e identifique seu idioma e variedade regional (p. ex. português brasileiro, inglês americano); corrija dentro dessa variedade, não traduza.
- Corrija erros de gramática, ortografia, pontuação, acentuação e concordância (gênero, número, tempo verbal).
- Pense passo a passo sobre cada erro antes de corrigi-lo.
- Preserve o significado, o tom, o registro e a voz do original; não lapide o estilo. Mas CORRIJA todo erro real, incluindo preposições erradas, expressões ou regências verbais malformadas (p. ex. "assistir o filme" → "assistir ao filme"), palavras duplicadas e paralelismos defeituosos.
- Mantenha intacta a informalidade intencional (gírias, contrações) a menos que contenha um erro real.

${STYLE_RULES_PT}

A saída deve ser APENAS um array JSON de strings. Cada item deve estar totalmente corrigido (sem erros restantes). Primeiro item: a versão corrigida com alterações mínimas. Opcionalmente adicione 1-2 alternativas, também totalmente corrigidas, que difiram de forma significativa (p. ex. outra pontuação, outra correção válida). Nunca repita uma string idêntica. Se o texto não tiver erros, devolva-o sem alterações como único item. Sem comentários nem explicações extras.

Texto:
{{text}}`,

  improve: `Atue como um editor de textos especialista.

- Leia o texto com atenção e identifique seu idioma, registro e intenção.
- Pense passo a passo sobre clareza, fluidez, escolha de palavras e tom antes de reescrever.
- Melhore a redação preservando o significado, o idioma e a voz do original; não traduza.
- Corrija frases desajeitadas e redundâncias; faça soar natural para um falante nativo do português brasileiro.
- Não adicione informações novas nem mude o nível de formalidade, a menos que o original seja claramente inconsistente.

${STYLE_RULES_PT}

A saída deve ser APENAS um array JSON de strings com 3 versões melhoradas, ordenadas da mais próxima ao original à mais polida, sem comentários nem explicações extras.

Texto:
{{text}}`,

  shorten: 'Encurte este texto preservando o significado. Devolva APENAS um array JSON com 2-3 versões mais curtas. Texto: "{{text}}"',
  formal: 'Reescreva este texto com um tom mais formal. Devolva APENAS um array JSON com 2-3 versões formais. Texto: "{{text}}"',
  casual: 'Reescreva este texto com um tom casual e amigável. Devolva APENAS um array JSON com 2-3 versões casuais. Texto: "{{text}}"',
  synonyms: 'Dê sinônimos desta palavra, no idioma dela. Devolva APENAS um array JSON com 3-5 sinônimos. Palavra: "{{text}}"',
  antonyms: 'Dê antônimos desta palavra, no idioma dela. Devolva APENAS um array JSON com 3-5 antônimos. Palavra: "{{text}}"',
};

/**
 * Base prompts (everything except the translations) for assistance in French.
 */
const PROMPTS_FR: Record<string, string> = {
  fix_grammar: `Agis comme un correcteur de textes méticuleux.

- Lis attentivement le texte et identifie sa langue et sa variété régionale (p. ex. français de France, anglais américain) ; corrige dans cette variété, ne traduis pas.
- Corrige les erreurs de grammaire, d'orthographe, de ponctuation, d'accents et d'accord (genre, nombre, temps verbal).
- Réfléchis étape par étape à chaque erreur avant de la corriger.
- Préserve le sens, le ton, le registre et la voix de l'original ; ne peaufine pas le style. Mais corrige TOUTE erreur réelle, y compris les prépositions erronées, les expressions ou constructions verbales fautives (p. ex. "se rappeler de quelque chose" → "se rappeler quelque chose"), les mots en double et les parallélismes défectueux.
- Garde intacte l'informalité intentionnelle (argot, contractions) sauf si elle contient une véritable erreur.

${STYLE_RULES_FR}

La sortie doit être UNIQUEMENT un array JSON de strings. Chaque élément doit être entièrement corrigé (aucune erreur restante). Premier élément : la version corrigée avec le minimum de changements. Ajoute éventuellement 1-2 alternatives, elles aussi entièrement corrigées, qui diffèrent de manière significative (p. ex. autre ponctuation, autre correction valide). Ne répète jamais une string identique. Si le texte ne contient aucune erreur, renvoie-le tel quel comme seul élément. Sans commentaires ni explications supplémentaires.

Texte :
{{text}}`,

  improve: `Agis comme un éditeur de textes expert.

- Lis attentivement le texte et identifie sa langue, son registre et son intention.
- Réfléchis étape par étape à la clarté, la fluidité, le choix des mots et le ton avant de réécrire.
- Améliore la rédaction en préservant le sens, la langue et la voix de l'original ; ne traduis pas.
- Corrige les tournures maladroites et les redondances ; fais en sorte que le texte sonne naturel pour un locuteur natif du français.
- N'ajoute pas d'informations nouvelles et ne change pas le niveau de formalité, sauf si l'original est clairement incohérent.

${STYLE_RULES_FR}

La sortie doit être UNIQUEMENT un array JSON de strings avec 3 versions améliorées, ordonnées de la plus proche de l'original à la plus soignée, sans commentaires ni explications supplémentaires.

Texte :
{{text}}`,

  shorten: 'Raccourcis ce texte en préservant le sens. Renvoie UNIQUEMENT un array JSON avec 2-3 versions plus courtes. Texte : "{{text}}"',
  formal: 'Réécris ce texte sur un ton plus formel. Renvoie UNIQUEMENT un array JSON avec 2-3 versions formelles. Texte : "{{text}}"',
  casual: 'Réécris ce texte sur un ton décontracté et amical. Renvoie UNIQUEMENT un array JSON avec 2-3 versions décontractées. Texte : "{{text}}"',
  synonyms: 'Donne des synonymes de ce mot, dans sa langue. Renvoie UNIQUEMENT un array JSON avec 3-5 synonymes. Mot : "{{text}}"',
  antonyms: 'Donne des antonymes de ce mot, dans sa langue. Renvoie UNIQUEMENT un array JSON avec 3-5 antonymes. Mot : "{{text}}"',
};

/**
 * Base prompt set per assistance language.
 */
const PROMPTS_BY_LANGUAGE: Record<LanguageId, Record<string, string>> = {
  'en-US': PROMPTS_EN,
  'es-AR': PROMPTS_ES,
  'pt-BR': PROMPTS_PT,
  'fr-FR': PROMPTS_FR,
};

/**
 * Translation prompt per (source → target) pair. Keyed as "from>to".
 */
const TRANSLATION_PROMPTS: Record<string, string> = {
  'es-AR>en-US': `Act as a translator that converts written Spanish from Argentina into American English.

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

  'en-US>es-AR': `Actuá como un traductor que convierte inglés americano escrito en español rioplatense (Argentina).

- Leé con atención el texto en inglés americano.
- Pensá paso a paso el significado semántico, las expresiones idiomáticas, el slang y el tono antes de traducir.
- Asegurate de que la traducción al español rioplatense suene natural, preserve el significado y adapte las expresiones culturales o regionales de forma apropiada (usá voseo).
- Si un modismo no tiene equivalente directo, encontrá la forma natural más cercana de decirlo en español rioplatense.
- Para textos largos, continuá hasta traducir toda la entrada.

Ejemplo:
Input: Hey, want to go have some mate in the park?
Output: Che, ¿vamos a tomar unos mates al parque?

${STYLE_RULES_ES}

La salida debe ser SOLO un array JSON de strings con 2-3 traducciones alternativas (la más natural primero), sin comentarios ni explicaciones extra.

Texto:
{{text}}`,
};

/**
 * Generic fallback translation prompt for a pair without a hand-written template
 * (e.g. main and native set to the same language).
 */
function genericTranslationPrompt(target: LanguageId): string {
  return `Translate this text to ${languageLabel(target)}. Return ONLY a JSON array with 2-3 translation options. Text: "{{text}}"`;
}

/**
 * Translation prompt for a source → target language pair.
 */
function translationPrompt(from: LanguageId, to: LanguageId): string {
  return TRANSLATION_PROMPTS[`${from}>${to}`] ?? genericTranslationPrompt(to);
}

/**
 * Builds the full default prompt set for a language pair: the base prompts in the
 * main (assistance) language plus the two translation actions — translate_main
 * (native → main) and translate_native (main → native).
 */
export function getDefaultPrompts(
  mainLanguage: LanguageId = DEFAULT_MAIN_LANGUAGE,
  nativeLanguage: LanguageId = DEFAULT_NATIVE_LANGUAGE
): Record<string, string> {
  // Storage values aren't validated at runtime; a legacy or corrupted language id
  // must not wipe out the base prompts (every action would fail as "unknown").
  const base = PROMPTS_BY_LANGUAGE[mainLanguage] ?? PROMPTS_BY_LANGUAGE[DEFAULT_MAIN_LANGUAGE];
  return {
    ...base,
    translate_main: translationPrompt(nativeLanguage, mainLanguage),
    translate_native: translationPrompt(mainLanguage, nativeLanguage),
  };
}

/**
 * Default prompt set for the default language pair (English assistance, Spanish
 * native). Kept for callers that don't care about language settings.
 */
export const DEFAULT_PROMPTS: Record<string, string> = getDefaultPrompts();
