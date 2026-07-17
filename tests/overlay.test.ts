// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Tests for the content script's floating suggestions overlay: it must appear when the
 * background sends loading/result messages (context-menu flow) and when the keyboard
 * shortcut triggers an improve on the current selection.
 */

type MessageListener = (message: any) => void;

let messageListener: MessageListener | undefined;
let sendMessage: ReturnType<typeof vi.fn>;

function stubChrome() {
  sendMessage = vi.fn().mockResolvedValue(undefined);
  (globalThis as any).chrome = {
    runtime: {
      getManifest: () => ({ version: 'test' }),
      onMessage: {
        addListener: (fn: MessageListener) => {
          messageListener = fn;
        },
      },
      sendMessage,
    },
  };
}

async function mountContentScript() {
  vi.resetModules();
  const mod = await import('../entrypoints/content');
  // defineContentScript returns the definition; run its main() like the browser would.
  (mod.default as any).main();
}

beforeEach(async () => {
  stubChrome();
  document.body.innerHTML = '';
  document.head.querySelector('#ai-writer-styles')?.remove();
  await mountContentScript();
});

describe('suggestions overlay', () => {
  it('shows the loading overlay when the background reports processing started', () => {
    messageListener!({ type: 'AI_WRITER_LOADING', selectedText: 'hello world' });

    const overlay = document.getElementById('ai-writer-overlay');
    expect(overlay).not.toBeNull();
    expect(overlay!.textContent).toContain('Processing with AI...');
    expect(overlay!.textContent).toContain('hello world');
  });

  it('shows the suggestions overlay when results arrive', () => {
    messageListener!({
      type: 'AI_WRITER_RESULT',
      selectedText: 'helo wrld',
      suggestions: ['hello world', 'hi world'],
      action: 'fix_grammar',
    });

    const overlay = document.getElementById('ai-writer-overlay');
    expect(overlay).not.toBeNull();
    const items = overlay!.querySelectorAll('.ai-suggestion');
    expect(items.length).toBe(2);
    expect(overlay!.textContent).toContain('hello world');
  });

  it('shows the error overlay on failures', () => {
    messageListener!({ type: 'AI_WRITER_ERROR', error: 'Missing API key' });

    const overlay = document.getElementById('ai-writer-overlay');
    expect(overlay).not.toBeNull();
    expect(overlay!.textContent).toContain('Missing API key');
  });

  it('shows the loading overlay when the keyboard shortcut fires on selected page text', () => {
    document.body.innerHTML = '<p id="para">some text to improve</p>';
    const range = document.createRange();
    range.selectNodeContents(document.getElementById('para')!);
    const selection = window.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);

    messageListener!({ type: 'AI_WRITER_TRIGGER_IMPROVE' });

    expect(document.getElementById('ai-writer-overlay')).not.toBeNull();
    expect(sendMessage).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'AI_WRITER_PROCESS', action: 'improve' }),
      expect.any(Function)
    );
  });

  it('renders without innerHTML so Trusted Types CSP pages (e.g. Google search) work', () => {
    // Simulate a `require-trusted-types-for 'script'` page: any innerHTML assignment throws.
    const proto = Element.prototype as any;
    const original = Object.getOwnPropertyDescriptor(proto, 'innerHTML')!;
    Object.defineProperty(proto, 'innerHTML', {
      configurable: true,
      get: original.get,
      set() {
        throw new TypeError("This document requires 'TrustedHTML' assignment.");
      },
    });
    try {
      messageListener!({
        type: 'AI_WRITER_RESULT',
        selectedText: 'helo',
        suggestions: ['hello'],
        action: 'fix_grammar',
      });
      const overlay = document.getElementById('ai-writer-overlay');
      expect(overlay).not.toBeNull();
      expect(overlay!.querySelectorAll('.ai-suggestion').length).toBe(1);
    } finally {
      Object.defineProperty(proto, 'innerHTML', original);
    }
  });

  it('shows the loading overlay when the shortcut fires on a selection inside an input', () => {
    // window.getSelection() is empty for input/textarea selections in Chrome; the
    // content script must fall back to the element's selectionStart/End.
    document.body.innerHTML = '<input id="field" value="some text to improve" />';
    const input = document.getElementById('field') as HTMLInputElement;
    input.focus();
    input.setSelectionRange(0, input.value.length);
    window.getSelection()?.removeAllRanges();

    messageListener!({ type: 'AI_WRITER_TRIGGER_IMPROVE' });

    expect(document.getElementById('ai-writer-overlay')).not.toBeNull();
    expect(sendMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'AI_WRITER_PROCESS',
        action: 'improve',
        text: 'some text to improve',
      }),
      expect.any(Function)
    );
  });
});
