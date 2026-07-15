import { defineBackground } from 'wxt/sandbox';

function isSingleWord(text: string): boolean {
  return text.trim().split(/\s+/).length === 1;
}

export default defineBackground(() => {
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
  const PHRASE_ITEMS = ['ai-fix-grammar', 'ai-improve', 'ai-shorten', 'ai-formal', 'ai-casual'];
  const WORD_ITEMS   = ['ai-synonyms', 'ai-antonyms'];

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

    chrome.tabs.sendMessage(tab.id, {
      type: 'AI_WRITER_LOADING',
      selectedText: text,
    });

    try {
      const result = await processWithAI(text, action);
      chrome.tabs.sendMessage(tab.id, {
        type: 'AI_WRITER_RESULT',
        selectedText: text,
        suggestions: result,
        action,
      });
    } catch (error: any) {
      chrome.tabs.sendMessage(tab.id, {
        type: 'AI_WRITER_ERROR',
        error: error.message,
      });
    }
  });

  // ── Message Handler (from content/popup) ───────────────────────────────────
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message.type === 'AI_WRITER_PROCESS') {
      processWithAI(message.text, message.action)
        .then((result) => sendResponse({ success: true, suggestions: result }))
        .catch((err) => sendResponse({ success: false, error: err.message }));
      return true;
    }
  });

  // ── AI Processing ───────────────────────────────────────────────────────────
  const DEFAULT_PROMPTS: Record<string, string> = {
    fix_grammar:  'Fix grammar and spelling errors in this text. Return ONLY a JSON array with 2-3 corrected versions. Text: "{{text}}"',
    improve:      'Improve the writing quality of this text. Return ONLY a JSON array with 3 improved versions. Text: "{{text}}"',
    shorten:      'Shorten this text while preserving meaning. Return ONLY a JSON array with 2-3 shorter versions. Text: "{{text}}"',
    formal:       'Rewrite this text in a more formal tone. Return ONLY a JSON array with 2-3 formal versions. Text: "{{text}}"',
    casual:       'Rewrite this text in a casual, friendly tone. Return ONLY a JSON array with 2-3 casual versions. Text: "{{text}}"',
    synonyms:     'Give synonyms for this word, in its language. Return ONLY a JSON array with 3-5 synonyms. Word: "{{text}}"',
    antonyms:     'Give antonyms for this word, in its language. Return ONLY a JSON array with 3-5 antonyms. Word: "{{text}}"',
    translate_en: 'Translate this text to English. Return ONLY a JSON array with 2-3 translation options. Text: "{{text}}"',
    translate_es: 'Translate this text to Spanish. Return ONLY a JSON array with 2-3 translation options. Text: "{{text}}"',
  };

  interface StoredSettings {
    provider?: 'anthropic' | 'openai';
    apiKey?: string;
    model?: string;
    customPrompts?: Record<string, string>;
  }

  async function processWithAI(text: string, action: string): Promise<string[]> {
    const settings: StoredSettings = await chrome.storage.sync.get([
      'provider', 'apiKey', 'model', 'customPrompts',
    ]);

    if (!settings.apiKey) {
      throw new Error('Missing API key. Set it in the extension options.');
    }

    const template = settings.customPrompts?.[action]?.trim() || DEFAULT_PROMPTS[action];
    if (!template) throw new Error(`Unknown action: ${action}`);
    const prompt = template.replaceAll('{{text}}', text);

    const provider = settings.provider || 'anthropic';
    const raw = provider === 'anthropic'
      ? await callAnthropic(settings.apiKey, settings.model || 'claude-sonnet-4-20250514', prompt)
      : await callOpenAI(settings.apiKey, settings.model || 'gpt-4o', prompt);

    return parseSuggestions(raw);
  }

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
        max_tokens: 1024,
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error?.message || `Anthropic API error (${res.status})`);
    return data.content?.[0]?.text || '';
  }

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
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error?.message || `OpenAI API error (${res.status})`);
    return data.choices?.[0]?.message?.content || '';
  }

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
