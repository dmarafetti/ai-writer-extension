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
import { getProvider } from '../lib/ai/registry';
import { resolveModel } from '../lib/ai/resolve-model';
import type { AIProviderId } from '../lib/ai/types';
import { DEFAULT_EXPECTED_MS, updateExpectedMs, type ProgressUpdate } from '../lib/progress';

export default defineBackground(() => {
  /**
   * Sends a message to a tab, swallowing the error thrown when the content script is
   * not injected there (chrome:// pages, tabs opened before the extension was loaded).
   */
  function safeSend(tabId: number, message: unknown): void {
    chrome.tabs.sendMessage(tabId, message).catch(() => {});
  }

  // ── Keyboard shortcuts (chrome.commands, remappable at chrome://extensions/shortcuts) ─
  chrome.commands.onCommand.addListener((command, tab) => {
    if (!tab?.id) return;
    if (command === 'improve-selection') {
      safeSend(tab.id, { type: 'AI_WRITER_TRIGGER', action: 'improve' });
    } else if (command === 'fix-grammar-selection') {
      safeSend(tab.id, { type: 'AI_WRITER_TRIGGER', action: 'fix_grammar' });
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

    const tabId = tab.id;
    try {
      const result = await processWithAI(text, action, undefined, (update) =>
        safeSend(tabId, { type: 'AI_WRITER_PROGRESS', ...update })
      );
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
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'AI_WRITER_SELECTION') {
      updateMenusForSelection(message.text || '');
      return;
    }
    if (message.type === 'AI_WRITER_PROCESS') {
      (async () => {
        try {
          // Requests from a page (keyboard shortcut) get progress updates in their
          // overlay; the options page's "Test connection" has no tab and gets none.
          const tabId = sender.tab?.id;
          const onProgress = tabId === undefined
            ? undefined
            : (update: ProgressUpdate) => safeSend(tabId, { type: 'AI_WRITER_PROGRESS', ...update });
          const result = await processWithAI(message.text, message.action, message.settingsOverride, onProgress);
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
    provider?: AIProviderId;
    apiKey?: string;
    model?: string;
    /** True when the user explicitly entered the model id via "Custom model". */
    customModel?: boolean;
    customPrompts?: Record<string, string>;
    mainLanguage?: LanguageId;
    nativeLanguage?: LanguageId;
  }

  /**
   * Runs the given action's prompt (custom or default) against the configured AI provider
   * and returns the parsed list of suggestions. `onProgress` is called at each stage so
   * the overlay can show what is happening while the request is pending.
   */
  async function processWithAI(
    text: string,
    action: string,
    settingsOverride?: StoredSettings,
    onProgress: (update: ProgressUpdate) => void = () => {}
  ): Promise<string[]> {
    onProgress({ status: 'Preparing request…', percent: 5 });
    const stored: StoredSettings = await chrome.storage.sync.get([
      'provider', 'apiKey', 'model', 'customModel', 'customPrompts', 'mainLanguage', 'nativeLanguage',
    ]);
    const { apiKey: localKey, requestDurations = {} } = (await chrome.storage.local.get([
      'apiKey', 'requestDurations',
    ])) as { apiKey?: string; requestDurations?: Record<string, number> };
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

    const provider = getProvider(settings.provider);
    const model = resolveModel(provider, settings.model, settings.customModel);
    const command = provider.createCommand(settings.apiKey, model, prompt);

    // The request is not streamed, so the wait is estimated from how long earlier
    // requests to this same model took (see lib/progress.ts).
    const durationKey = `${provider.id}:${model}`;
    const modelLabel = provider.models.find((m) => m.value === model)?.label || model;
    onProgress({
      status: `Waiting for ${modelLabel}…`,
      percent: 10,
      expectedMs: requestDurations[durationKey] || DEFAULT_EXPECTED_MS,
    });
    const startedAt = Date.now();
    const raw = await command.execute();
    const elapsedMs = Date.now() - startedAt;

    onProgress({ status: 'Reading response…', percent: 98 });
    // Fire-and-forget: remembering the duration must not delay or fail the result.
    chrome.storage.local
      .set({
        requestDurations: {
          ...requestDurations,
          [durationKey]: updateExpectedMs(requestDurations[durationKey], elapsedMs),
        },
      })
      .catch(() => {});

    return parseSuggestions(raw);
  }

});
