import { defineBackground } from 'wxt/sandbox';
import { DEFAULT_PROMPTS } from '../lib/prompts';

/**
 * Returns true when the selection is a single word (used to toggle word-level menu
 * items).
 */
function isSingleWord(text: string): boolean {
  return text.trim().split(/\s+/).length === 1;
}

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
        title: 'AI Writer',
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

      // Shared
      chrome.contextMenus.create({ id: 'ai-translate-en', parentId: 'ai-writer-root', title: '🌐 Translate to English',  contexts: ['selection'] });
      chrome.contextMenus.create({ id: 'ai-translate-es', parentId: 'ai-writer-root', title: '🌐 Translate to Spanish', contexts: ['selection'] });
    });
  });

  // ── Show/hide items based on selection type ─────────────────────────────────
  /**
   * Menu item ids shown only when the selection is a phrase (more than one word).
   */
  const PHRASE_ITEMS = ['ai-fix-grammar', 'ai-improve', 'ai-shorten', 'ai-formal', 'ai-casual'];
  /**
   * Menu item ids shown only when the selection is a single word.
   */
  const WORD_ITEMS   = ['ai-synonyms', 'ai-antonyms'];

  /**
   * Firefox-only event fired before the context menu is displayed (undefined in Chrome).
   */
  const onShown = (chrome.contextMenus as any).onShown;
  if (onShown) {
    onShown.addListener((info: { selectionText?: string }) => {
      const word = isSingleWord(info.selectionText || '');
      const updates = [
        ...PHRASE_ITEMS.map(id => chrome.contextMenus.update(id, { visible: !word })),
        ...WORD_ITEMS.map(id   => chrome.contextMenus.update(id, { visible: word  })),
      ];
      Promise.all(updates).then(() => (chrome.contextMenus as any).refresh());
    });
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
      'ai-translate-en': 'translate_en',
      'ai-translate-es': 'translate_es',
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
      });
    } catch (error: any) {
      safeSend(tab.id, {
        type: 'AI_WRITER_ERROR',
        error: error.message,
      });
    }
  });

  // ── Message Handler (from content/popup) ───────────────────────────────────
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message.type === 'AI_WRITER_PROCESS') {
      processWithAI(message.text, message.action, message.settingsOverride)
        .then((result) => sendResponse({ success: true, suggestions: result }))
        .catch((err) => sendResponse({ success: false, error: err.message }));
      return true;
    }
  });

  // ── AI Processing ───────────────────────────────────────────────────────────

  /**
   * Shape of the user settings persisted in chrome.storage.sync by the options page.
   */
  interface StoredSettings {
    provider?: 'anthropic' | 'openai';
    apiKey?: string;
    model?: string;
    customPrompts?: Record<string, string>;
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
      'provider', 'apiKey', 'model', 'customPrompts',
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

    const template = settings.customPrompts?.[action]?.trim() || DEFAULT_PROMPTS[action];
    if (!template) throw new Error(`Unknown action: ${action}`);
    const prompt = template.replaceAll('{{text}}', text);

    const provider = settings.provider || 'anthropic';
    const raw = provider === 'anthropic'
      ? await callAnthropic(settings.apiKey, settings.model || 'claude-sonnet-4-20250514', prompt)
      : await callOpenAI(settings.apiKey, settings.model || 'gpt-5.6-sol', prompt);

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
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error?.message || `Anthropic API error (${res.status})`);
    return data.content?.[0]?.text || '';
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
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error?.message || `OpenAI API error (${res.status})`);
    return data.choices?.[0]?.message?.content || '';
  }

  /**
   * Extracts the JSON array of suggestions from the model reply, falling back to plain
   * text.
   */
  function parseSuggestions(raw: string): string[] {
    // The model is asked for a JSON array, but may wrap it in ```json fences or prose.
    const match = raw.match(/\[[\s\S]*\]/);
    if (match) {
      try {
        const arr = JSON.parse(match[0]);
        if (Array.isArray(arr)) {
          const items = arr.map((s) => String(s).trim()).filter(Boolean);
          if (items.length > 0) return items;
        }
      } catch {
        // fall through to plain-text handling
      }
    }
    const cleaned = raw.replace(/```(?:json)?/g, '').trim();
    if (!cleaned) throw new Error('The API returned an empty response.');
    return [cleaned];
  }
});
