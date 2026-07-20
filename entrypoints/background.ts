import { defineBackground } from 'wxt/sandbox';
import {
  getDefaultPrompts,
  languageLabel,
  DEFAULT_MAIN_LANGUAGE,
  DEFAULT_NATIVE_LANGUAGE,
  type LanguageId,
} from '../lib/prompts';
import { parseSuggestions } from '../lib/parse';
import { contextMenuVisibility } from '../lib/menus';

export default defineBackground(() => {
  /**
   * Sends a message to a tab, swallowing the error thrown when the content script is
   * not injected there (chrome:// pages, tabs opened before the extension was loaded).
   */
  function safeSend(tabId: number, message: unknown): void {
    chrome.tabs.sendMessage(tabId, message).catch(() => {});
  }

  // ── Keyboard shortcut (chrome.commands, remappable at chrome://extensions/shortcuts) ─
  chrome.commands.onCommand.addListener((command, tab) => {
    if (command === 'improve-selection' && tab?.id) {
      safeSend(tab.id, { type: 'AI_WRITER_TRIGGER_IMPROVE' });
    }
  });

  // ── Context Menu Setup ──────────────────────────────────────────────────────
  // removeAll first to avoid duplicate ID errors on hot reload / extension update
  chrome.runtime.onInstalled.addListener(() => {
    chrome.contextMenus.removeAll(() => {
      chrome.contextMenus.create({
        id: 'ai-writer-root',
        title: 'AI Writing Assistant',
        contexts: ['selection'],
      });

      // Phrase items
      chrome.contextMenus.create({ id: 'ai-fix-grammar',  parentId: 'ai-writer-root', title: '✏️ Fix grammar', contexts: ['selection'] });
      chrome.contextMenus.create({ id: 'ai-improve',      parentId: 'ai-writer-root', title: '✨ Improve writing',  contexts: ['selection'] });
      chrome.contextMenus.create({ id: 'ai-shorten',      parentId: 'ai-writer-root', title: '✂️ Shorten',            contexts: ['selection'] });
      chrome.contextMenus.create({ id: 'ai-formal',       parentId: 'ai-writer-root', title: '👔 Make more formal',   contexts: ['selection'] });
      chrome.contextMenus.create({ id: 'ai-casual',       parentId: 'ai-writer-root', title: '😊 Make more casual',   contexts: ['selection'] });

      // Word items
      chrome.contextMenus.create({ id: 'ai-synonyms',     parentId: 'ai-writer-root', title: '📖 Synonyms',          contexts: ['selection'] });
      chrome.contextMenus.create({ id: 'ai-antonyms',     parentId: 'ai-writer-root', title: '🔄 Antonyms',          contexts: ['selection'] });

      // Shared — titles depend on the configured language pair
      chrome.contextMenus.create({ id: 'ai-translate-main',   parentId: 'ai-writer-root', title: '🌐 Translate', contexts: ['selection'] });
      chrome.contextMenus.create({ id: 'ai-translate-native', parentId: 'ai-writer-root', title: '🌐 Translate', contexts: ['selection'] });
      updateTranslateMenuTitles();
    });
    migrateLegacyPromptKeys();
  });

  /**
   * One-shot migration: custom prompts saved before the language refactor used the
   * translate_en / translate_es action ids. Carry them over to translate_main /
   * translate_native (the pre-refactor pair was English main, Spanish native) so
   * they aren't left as orphaned data against the 8KB sync quota.
   */
  async function migrateLegacyPromptKeys(): Promise<void> {
    const { customPrompts } = await chrome.storage.sync.get('customPrompts') as {
      customPrompts?: Record<string, string>;
    };
    if (!customPrompts) return;
    const { translate_en, translate_es, ...migrated } = customPrompts;
    if (translate_en === undefined && translate_es === undefined) return;
    if (translate_en && !migrated.translate_main) migrated.translate_main = translate_en;
    if (translate_es && !migrated.translate_native) migrated.translate_native = translate_es;
    await chrome.storage.sync.set({ customPrompts: migrated });
  }

  /**
   * Sets the translate menu titles to "Translate to {language}" based on the
   * main/native languages saved in the options page.
   */
  async function updateTranslateMenuTitles(): Promise<void> {
    const { mainLanguage, nativeLanguage } = await chrome.storage.sync.get([
      'mainLanguage', 'nativeLanguage',
    ]) as { mainLanguage?: LanguageId; nativeLanguage?: LanguageId };
    const main = mainLanguage || DEFAULT_MAIN_LANGUAGE;
    const native = nativeLanguage || DEFAULT_NATIVE_LANGUAGE;
    try {
      await Promise.all([
        chrome.contextMenus.update('ai-translate-main',   { title: `🌐 Translate to ${languageLabel(main)}` }),
        chrome.contextMenus.update('ai-translate-native', { title: `🌐 Translate to ${languageLabel(native)}` }),
      ]);
    } catch {
      // Menus may not exist yet (first run before onInstalled); safe to ignore.
    }
  }

  // Keep the translate menu titles in sync with the language settings.
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'sync' && (changes.mainLanguage || changes.nativeLanguage)) {
      updateTranslateMenuTitles();
    }
  });

  // ── Show/hide items based on selection type ─────────────────────────────────
  /**
   * Toggles menu items so a single-word selection shows synonyms/antonyms and a phrase
   * shows the rewrite actions. Driven by selection-change messages from content scripts,
   * since Chrome has no onShown event to adjust the menu at open time.
   */
  async function updateMenusForSelection(selectionText: string): Promise<void> {
    try {
      await Promise.all(
        Object.entries(contextMenuVisibility(selectionText)).map(([id, visible]) =>
          chrome.contextMenus.update(id, { visible })
        )
      );
    } catch {
      // Menus may not exist yet (first run before onInstalled); safe to ignore.
    }
  }

  // ── Context Menu Click Handler ──────────────────────────────────────────────
  chrome.contextMenus.onClicked.addListener(async (info, tab) => {
    if (!tab?.id || !info.selectionText) return;

    const text = info.selectionText;
    const menuId = info.menuItemId as string;

    /**
     * Maps context-menu item ids to the internal action ids used by the prompts.
     */
    const actionMap: Record<string, string> = {
      'ai-fix-grammar':  'fix_grammar',
      'ai-improve':      'improve',
      'ai-shorten':      'shorten',
      'ai-formal':       'formal',
      'ai-casual':       'casual',
      'ai-synonyms':     'synonyms',
      'ai-antonyms':     'antonyms',
      'ai-translate-main':   'translate_main',
      'ai-translate-native': 'translate_native',
    };

    const action = actionMap[menuId];
    if (!action) return;

    safeSend(tab.id, {
      type: 'AI_WRITER_LOADING',
      selectedText: text,
    });

    try {
      const result = await processWithAI(text, action);
      safeSend(tab.id, {
        type: 'AI_WRITER_RESULT',
        selectedText: text,
        suggestions: result,
        action,
        actionLabel: await translationActionLabel(action),
      });
    } catch (error: any) {
      safeSend(tab.id, {
        type: 'AI_WRITER_ERROR',
        error: error.message,
      });
    }
  });

  /**
   * Overlay header label for the translate actions, naming the configured target
   * language ("🌐 Translation to Français"). Undefined for every other action —
   * the content script has its own static labels for those.
   */
  async function translationActionLabel(action: string): Promise<string | undefined> {
    if (action !== 'translate_main' && action !== 'translate_native') return undefined;
    const { mainLanguage, nativeLanguage } = await chrome.storage.sync.get([
      'mainLanguage', 'nativeLanguage',
    ]) as { mainLanguage?: LanguageId; nativeLanguage?: LanguageId };
    const target = action === 'translate_main'
      ? (mainLanguage || DEFAULT_MAIN_LANGUAGE)
      : (nativeLanguage || DEFAULT_NATIVE_LANGUAGE);
    return `🌐 Translation to ${languageLabel(target)}`;
  }

  // ── Message Handler (from content/popup) ───────────────────────────────────
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message.type === 'AI_WRITER_SELECTION') {
      updateMenusForSelection(message.text || '');
      return;
    }
    if (message.type === 'AI_WRITER_PROCESS') {
      (async () => {
        try {
          const result = await processWithAI(message.text, message.action, message.settingsOverride);
          sendResponse({ success: true, suggestions: result });
        } catch (err: any) {
          sendResponse({ success: false, error: err.message });
        }
      })();
      return true; // keeps the message channel open for the async response
    }
  });

  // ── AI Processing ───────────────────────────────────────────────────────────

  /**
   * Shape of the user settings persisted in chrome.storage.sync by the options page.
   */
  interface StoredSettings {
    provider?: 'anthropic' | 'openai' | 'google';
    apiKey?: string;
    model?: string;
    customPrompts?: Record<string, string>;
    mainLanguage?: LanguageId;
    nativeLanguage?: LanguageId;
  }

  /**
   * Runs the given action's prompt (custom or default) against the configured AI provider
   * and returns the parsed list of suggestions.
   */
  async function processWithAI(
    text: string,
    action: string,
    settingsOverride?: StoredSettings
  ): Promise<string[]> {
    const stored: StoredSettings = await chrome.storage.sync.get([
      'provider', 'apiKey', 'model', 'customPrompts', 'mainLanguage', 'nativeLanguage',
    ]);
    const { apiKey: localKey } = (await chrome.storage.local.get('apiKey')) as { apiKey?: string };
    // The API key lives in storage.local (not synced); fall back to sync for
    // keys saved by older versions. settingsOverride (used by the options
    // page's "Test connection") wins over everything.
    const settings: StoredSettings = {
      ...stored,
      ...(localKey && { apiKey: localKey }),
      ...settingsOverride,
    };

    if (!settings.apiKey) {
      throw new Error('Missing API key. Set it in the extension options.');
    }

    const defaults = getDefaultPrompts(settings.mainLanguage, settings.nativeLanguage);
    const template = settings.customPrompts?.[action]?.trim() || defaults[action];
    if (!template) throw new Error(`Unknown action: ${action}`);
    const prompt = template.replaceAll('{{text}}', text);

    const provider = settings.provider || 'anthropic';
    let raw: string;
    if (provider === 'anthropic') {
      raw = await callAnthropic(settings.apiKey, settings.model || 'claude-sonnet-4-20250514', prompt);
    } else if (provider === 'google') {
      raw = await callGemini(settings.apiKey, settings.model || 'gemini-3.5-flash', prompt);
    } else {
      raw = await callOpenAI(settings.apiKey, settings.model || 'gpt-5.6-sol', prompt);
    }

    return parseSuggestions(raw);
  }

  /**
   * Sends the prompt to the Anthropic Messages API and returns the raw text reply.
   */
  async function callAnthropic(apiKey: string, model: string, prompt: string): Promise<string> {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model,
        max_tokens: 2048,
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    // Gateways can answer 5xx with HTML — don't let res.json() mask the status.
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error(data?.error?.message || `Anthropic API error (${res.status})`);
    return data?.content?.[0]?.text || '';
  }

  /**
   * Sends the prompt to the OpenAI Chat Completions API and returns the raw text reply.
   */
  async function callOpenAI(apiKey: string, model: string, prompt: string): Promise<string> {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', content: prompt }],
        // Reasoning models only — gpt-4* rejects this parameter.
        ...(/^(gpt-5|o\d)/.test(model) ? { reasoning_effort: 'medium' } : {}),
      }),
    });
    // Gateways can answer 5xx with HTML — don't let res.json() mask the status.
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error(data?.error?.message || `OpenAI API error (${res.status})`);
    return data?.choices?.[0]?.message?.content || '';
  }

  /**
   * Sends the prompt to the Gemini Interactions API (Google AI Studio) and returns the raw text reply.
   */
  async function callGemini(apiKey: string, model: string, prompt: string): Promise<string> {
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({ model, input: prompt }),
    });
    // Gateways can answer 5xx with HTML — don't let res.json() mask the status.
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new Error(data?.error?.message || `Gemini API error (${res.status})`);
    // The REST API returns a `steps` array (no top-level `output_text` — that's
    // an SDK-only convenience getter). Pull the text from the final model_output step.
    const steps = (data?.steps as Array<{ type: string; content?: Array<{ type: string; text?: string }> }>) || [];
    const lastOutput = [...steps].reverse().find((step) => step.type === 'model_output');
    return lastOutput?.content?.find((part) => part.type === 'text')?.text || '';
  }

});
