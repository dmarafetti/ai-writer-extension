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
      chrome.contextMenus.create({ id: 'ai-fix-grammar',  parentId: 'ai-writer-root', title: '✏️ Corregir gramática', contexts: ['selection'] });
      chrome.contextMenus.create({ id: 'ai-improve',      parentId: 'ai-writer-root', title: '✨ Mejorar redacción',  contexts: ['selection'] });
      chrome.contextMenus.create({ id: 'ai-shorten',      parentId: 'ai-writer-root', title: '✂️ Acortar',            contexts: ['selection'] });
      chrome.contextMenus.create({ id: 'ai-formal',       parentId: 'ai-writer-root', title: '👔 Hacer más formal',   contexts: ['selection'] });
      chrome.contextMenus.create({ id: 'ai-casual',       parentId: 'ai-writer-root', title: '😊 Hacer más casual',   contexts: ['selection'] });

      // Word items
      chrome.contextMenus.create({ id: 'ai-synonyms',     parentId: 'ai-writer-root', title: '📖 Sinónimos',          contexts: ['selection'] });
      chrome.contextMenus.create({ id: 'ai-antonyms',     parentId: 'ai-writer-root', title: '🔄 Antónimos',          contexts: ['selection'] });

      // Shared
      chrome.contextMenus.create({ id: 'ai-translate-en', parentId: 'ai-writer-root', title: '🌐 Traducir al inglés',  contexts: ['selection'] });
      chrome.contextMenus.create({ id: 'ai-translate-es', parentId: 'ai-writer-root', title: '🌐 Traducir al español', contexts: ['selection'] });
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
  async function processWithAI(_text: string, _action: string): Promise<string[]> {
    return ['--- this is fake translation ---'];
  }
});
