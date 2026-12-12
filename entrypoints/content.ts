import { defineContentScript } from 'wxt/sandbox';
import { clampPosition } from '../lib/text';
import { waitingPercent, type ProgressUpdate } from '../lib/progress';

export default defineContentScript({
  matches: ['<all_urls>'],
  runAt: 'document_idle',

  main() {
    console.log(`[AI Writing Assistant] content script v${chrome.runtime.getManifest().version} loaded`);

    // ── State ──────────────────────────────────────────────────────────────────
    /**
     * The floating suggestions panel currently in the DOM, if any.
     */
    let overlay: HTMLElement | null = null;
    /**
     * Last focused editable element (input, textarea or contenteditable) — replacement
     * target.
     */
    let targetElement: Element | null = null;
    /**
     * Status line, percentage and bar of the loading overlay; null in any other state.
     */
    let progressView: { status: HTMLElement; percent: HTMLElement; bar: HTMLElement } | null = null;
    /**
     * Timer advancing the estimated percentage while waiting for the model's reply.
     */
    let progressTimer: number | undefined;

    // ── Track last focused editable element ───────────────────────────────────
    document.addEventListener('focusin', (e) => {
      const el = e.target as Element;
      if (isEditableElement(el)) {
        targetElement = el;
      }
    });

    /**
     * Viewport coordinates of the last mouseup, used as a positioning fallback.
     */
    let lastMousePosition = { x: 0, y: 0 };
    /**
     * Bounding rect of the last visible selection, used to anchor the overlay.
     */
    let lastSelectionRect: DOMRect | null = null;
    /**
     * Selection range captured when the overlay opened; replacement fallback for
     * sites that collapse the selection despite the overlay's preventDefault.
     */
    let savedRange: Range | null = null;

    /**
     * Debounce timer for selection-change notifications to the background worker.
     */
    let selectionNotifyTimer: number | undefined;

    // Tell the background which kind of selection is active (word vs phrase) so it can
    // toggle the context-menu items before the menu opens. Debounced: selectionchange
    // fires on every caret move while dragging.
    document.addEventListener('selectionchange', () => {
      clearTimeout(selectionNotifyTimer);
      selectionNotifyTimer = window.setTimeout(() => {
        const text = window.getSelection()?.toString().trim() || '';
        if (text.length > 0) {
          chrome.runtime
            .sendMessage({ type: 'AI_WRITER_SELECTION', text })
            .catch(() => {}); // extension reloaded / worker unavailable — menu keeps last state
        }
      }, 150);
    });

    document.addEventListener('mouseup', (e) => {
      lastMousePosition = { x: e.clientX, y: e.clientY };
      const selection = window.getSelection();
      if (selection && selection.toString().trim().length > 0) {
        const rect = selection.getRangeAt(0).getBoundingClientRect();
        if (rect.width > 0 || rect.height > 0) {
          lastSelectionRect = rect;
        }
      }
    });

    // ── Message listener from background ──────────────────────────────────────
    chrome.runtime.onMessage.addListener((message) => {
      if (message.type === 'AI_WRITER_LOADING') {
        showOverlay('loading', message.selectedText);
      } else if (message.type === 'AI_WRITER_PROGRESS') {
        updateProgress(message);
      } else if (message.type === 'AI_WRITER_RESULT') {
        showOverlay('results', message.selectedText, message.suggestions, message.action, '', message.actionLabel);
      } else if (message.type === 'AI_WRITER_ERROR') {
        showOverlay('error', '', [], '', message.error);
      } else if (message.type === 'AI_WRITER_TRIGGER') {
        runSelectionAction(message.action);
      } else if (message.type === 'AI_WRITER_TRIGGER_IMPROVE') {
        // Legacy alias kept so older background builds still work during reload.
        runSelectionAction('improve');
      }
    });

    // ── Keyboard shortcuts (chrome.commands, relayed by background) ─────────────
    /**
     * Runs an action on the current selection and shows the overlay. Triggered by
     * extension keyboard shortcuts via a message from the background worker.
     */
    function runSelectionAction(action: string) {
      const text = getSelectedText();
      if (text.length === 0 || !action) return;
      showOverlay('loading', text);
      chrome.runtime.sendMessage(
        { type: 'AI_WRITER_PROCESS', text, action },
        (response) => {
          // Reading lastError also prevents Chrome's "Unchecked runtime.lastError"
          // console noise when the worker is gone (extension reloaded/updated).
          if (chrome.runtime.lastError) {
            showOverlay('error', '', [], '', chrome.runtime.lastError.message || 'The extension was reloaded. Refresh the page and try again.');
            return;
          }
          if (response?.success) {
            showOverlay('results', text, response.suggestions, action);
          } else {
            showOverlay('error', '', [], '', response?.error || 'Unknown error');
          }
        }
      );
    }

    // ── Loading progress ───────────────────────────────────────────────────────
    /**
     * Writes a status line and percentage into the loading overlay.
     */
    function renderProgress(status: string, percent: number) {
      if (!progressView) return;
      const clamped = Math.max(0, Math.min(100, Math.round(percent)));
      progressView.status.textContent = status;
      progressView.percent.textContent = `${clamped}%`;
      progressView.bar.style.width = `${clamped}%`;
      progressView.bar.parentElement?.setAttribute('aria-valuenow', String(clamped));
    }

    /**
     * Applies a progress update from the background. Updates carrying `expectedMs`
     * mark the wait for the model: the request is not streamed, so the percentage
     * keeps advancing on an estimate (and the status shows the elapsed seconds)
     * until the next update or the result arrives.
     */
    function updateProgress(update: ProgressUpdate) {
      // Ignore updates for a request whose overlay was closed or already replaced.
      if (!progressView) return;
      clearInterval(progressTimer);
      renderProgress(update.status, update.percent);
      const { expectedMs } = update;
      if (!expectedMs) return;

      const startedAt = Date.now();
      progressTimer = window.setInterval(() => {
        const elapsedMs = Date.now() - startedAt;
        const seconds = Math.floor(elapsedMs / 1000);
        renderProgress(
          seconds > 0 ? `${update.status} ${seconds}s` : update.status,
          waitingPercent(update.percent, elapsedMs, expectedMs)
        );
      }, 200);
    }

    // ── Overlay UI ─────────────────────────────────────────────────────────────
    /**
     * Creates an element with inline styles, text and children. The overlay is built
     * with DOM APIs instead of innerHTML: sites with a Trusted Types CSP (e.g. Google
     * search) block innerHTML assignments even from content scripts.
     */
    function el(
      tag: string,
      style: string,
      content: string | Node[] = []
    ): HTMLElement {
      const node = document.createElement(tag);
      if (style) node.setAttribute('style', style);
      if (typeof content === 'string') {
        node.textContent = content;
      } else {
        node.append(...content);
      }
      return node;
    }


    /**
     * Renders the floating panel near the selection in one of its three states (loading /
     * results / error).
     */
    function showOverlay(
      state: 'loading' | 'results' | 'error',
      original: string,
      suggestions: string[] = [],
      action = '',
      error = '',
      actionLabel = ''
    ) {
      removeOverlay();

      // Snapshot the selection now: some sites steal focus and collapse it before
      // the user clicks a suggestion, and replacing at a bare caret would duplicate
      // text instead of substituting it.
      const currentSelection = window.getSelection();
      savedRange = currentSelection && currentSelection.rangeCount > 0 && !currentSelection.isCollapsed
        ? currentSelection.getRangeAt(0).cloneRange()
        : null;

      const position = getSelectionPosition();

      overlay = document.createElement('div');
      overlay.id = 'ai-writer-overlay';
      overlay.setAttribute('style', `
        position: fixed;
        z-index: 2147483647;
        top: ${position.top}px;
        left: ${position.left}px;
        width: 380px;
        background: #0f0f0f;
        border: 1px solid #2a2a2a;
        border-radius: 12px;
        box-shadow: 0 8px 40px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.04);
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
        font-size: 13px;
        color: #e8e8e8;
        overflow: hidden;
        animation: aiWriterSlideIn 0.18s cubic-bezier(0.16, 1, 0.3, 1);
      `);

      // Inject keyframes
      injectStyles();

      // Keep pointer events inside the overlay: sites like GitHub listen on
      // document and close their modals/popovers on any outside click.
      // preventDefault on mousedown also stops the overlay from stealing focus,
      // which would collapse the selection before we can replace it.
      for (const eventType of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click']) {
        overlay.addEventListener(eventType, (e) => e.stopPropagation());
      }
      overlay.addEventListener('mousedown', (e) => e.preventDefault());

      if (state === 'loading') {
        const status = el('span', 'color: #888; font-size: 12px; letter-spacing: 0.02em; flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;', 'Processing with AI...');
        status.setAttribute('role', 'status');
        const percent = el('span', 'color: #7c6bff; font-size: 12px; font-weight: 600; font-variant-numeric: tabular-nums; flex-shrink: 0;', '0%');
        const bar = el('div', 'height: 100%; width: 0%; background: #7c6bff; transition: width 0.2s linear;');
        const track = el('div', 'height: 2px; background: #1e1e1e;', [bar]);
        track.setAttribute('role', 'progressbar');
        track.setAttribute('aria-valuemin', '0');
        track.setAttribute('aria-valuemax', '100');
        track.setAttribute('aria-valuenow', '0');
        progressView = { status, percent, bar };

        overlay.append(
          el('div', 'padding: 16px 18px; display: flex; align-items: center; gap: 10px;', [
            el('div', 'width: 6px; height: 6px; background: #7c6bff; border-radius: 50%; flex-shrink: 0; animation: aiPulse 1s infinite;'),
            status,
            percent,
          ]),
          track,
          el('div', 'padding: 12px 18px;', [
            el(
              'div',
              'background: #1a1a1a; border-radius: 6px; padding: 10px 12px; color: #555; font-size: 12px; line-height: 1.5; max-height: 60px; overflow: hidden; text-overflow: ellipsis;',
              original.slice(0, 120) + (original.length > 120 ? '…' : '')
            ),
          ])
        );
      } else if (state === 'results') {
        const actionLabels: Record<string, string> = {
          fix_grammar: '✏️ Grammar fixed',
          improve: '✨ Improved text',
          shorten: '✂️ Shorter version',
          formal: '👔 Formal tone',
          casual: '😊 Casual tone',
          synonyms: '📖 Synonyms',
          antonyms: '🔄 Antonyms',
          // translate_main / translate_native come pre-labeled by the background
          // (actionLabel), which knows the configured target language.
        };

        const suggestionItems = suggestions.map((s, i) => {
          const item = el(
            'div',
            `padding: 10px 12px; background: #161616; border: 1px solid #222; border-radius: 8px; cursor: pointer; transition: all 0.12s; line-height: 1.5; margin-bottom: ${i < suggestions.length - 1 ? '6px' : '0'};`,
            [
              el('div', 'display: flex; align-items: flex-start; gap: 8px;', [
                el(
                  'span',
                  'background: #7c6bff22; color: #7c6bff; font-size: 10px; font-weight: 600; padding: 2px 6px; border-radius: 4px; margin-top: 1px; flex-shrink: 0;',
                  String(i + 1)
                ),
                el('span', 'color: #d4d4d4; font-size: 13px;', s),
              ]),
            ]
          );
          item.className = 'ai-suggestion';
          item.addEventListener('mouseenter', () => {
            item.style.background = '#1e1e1e';
            item.style.borderColor = '#7c6bff44';
          });
          item.addEventListener('mouseleave', () => {
            item.style.background = '#161616';
            item.style.borderColor = '#222';
          });
          item.addEventListener('click', () => {
            replaceSelectedText(s);
            removeOverlay();
          });
          return item;
        });

        const closeBtn = el(
          'button',
          'background: none; border: none; cursor: pointer; color: #444; font-size: 16px; padding: 0; line-height: 1; transition: color 0.1s;',
          '✕'
        );
        closeBtn.addEventListener('click', removeOverlay);

        overlay.append(
          el('div', 'padding: 12px 16px; display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid #1e1e1e;', [
            el(
              'span',
              'font-size: 11px; color: #7c6bff; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase;',
              actionLabel || actionLabels[action] || '✨ Suggestions'
            ),
            closeBtn,
          ]),
          el('div', 'padding: 12px 14px; max-height: 280px; overflow-y: auto;', [
            ...suggestionItems,
            el('div', 'margin-top: 10px; padding-top: 10px; border-top: 1px solid #1a1a1a; display: flex; gap: 6px; align-items: center;', [
              el('span', 'font-size: 11px; color: #444;', 'Click to replace'),
              el('span', 'font-size: 11px; color: #2a2a2a;', '•'),
              el('span', 'font-size: 11px; color: #444;', 'Esc to close'),
            ]),
          ])
        );
      } else if (state === 'error') {
        const closeBtn = el(
          'button',
          'background: none; border: none; cursor: pointer; color: #444; font-size: 16px; padding: 0; line-height: 1; margin-left: auto;',
          '✕'
        );
        closeBtn.addEventListener('click', removeOverlay);

        overlay.append(
          el('div', 'padding: 14px 16px; display: flex; align-items: flex-start; gap: 10px;', [
            el('span', 'font-size: 16px;', '⚠️'),
            el('div', '', [
              el('div', 'font-size: 12px; color: #ff6b6b; font-weight: 500; margin-bottom: 4px;', 'Error'),
              el('div', 'font-size: 12px; color: #666;', error),
            ]),
            closeBtn,
          ])
        );
      }

      // Some documents (rare frames) have no body at document_idle.
      (document.body ?? document.documentElement).appendChild(overlay);

      // Close on outside click
      setTimeout(() => {
        document.addEventListener('mousedown', handleOutsideClick);
        document.addEventListener('keydown', handleEscape);
      }, 100);
    }

    /**
     * Closes the overlay when the user clicks anywhere outside of it.
     */
    function handleOutsideClick(e: MouseEvent) {
      if (overlay && !overlay.contains(e.target as Node)) {
        removeOverlay();
      }
    }

    /**
     * Closes the overlay when Escape is pressed.
     */
    function handleEscape(e: KeyboardEvent) {
      if (e.key === 'Escape') removeOverlay();
    }

    /**
     * Removes the overlay from the DOM and detaches its document-level listeners.
     */
    function removeOverlay() {
      overlay?.remove();
      overlay = null;
      clearInterval(progressTimer);
      progressView = null;
      savedRange = null;
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    }

    // ── Text Replacement ───────────────────────────────────────────────────────
    /**
     * Replaces the current selection with the chosen suggestion, in inputs/textareas or
     * contenteditable editors.
     */
    function replaceSelectedText(newText: string) {
      const selection = window.getSelection();

      // Standard inputs / textareas
      if (
        targetElement &&
        (targetElement instanceof HTMLInputElement || targetElement instanceof HTMLTextAreaElement)
      ) {
        const el = targetElement as HTMLInputElement | HTMLTextAreaElement;
        const start = el.selectionStart ?? 0;
        const end = el.selectionEnd ?? 0;
        const before = el.value.slice(0, start);
        const after = el.value.slice(end);
        el.value = before + newText + after;
        el.setSelectionRange(start + newText.length, start + newText.length);
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
        return;
      }

      // contenteditable (Slack, Notion, Gmail, etc.)
      // Use the live selection if it still spans text; fall back to the range
      // captured when the overlay opened. Never insert at a collapsed caret —
      // that would add the suggestion next to the original instead of replacing it.
      const range =
        selection && selection.rangeCount > 0 && !selection.isCollapsed
          ? selection.getRangeAt(0)
          : savedRange;
      if (range) {
        range.deleteContents();
        const textNode = document.createTextNode(newText);
        range.insertNode(textNode);
        range.setStartAfter(textNode);
        range.setEndAfter(textNode);
        selection?.removeAllRanges();
        selection?.addRange(range);

        // Trigger input events for React-based editors (Slack uses React)
        const editableEl = targetElement || document.activeElement;
        if (editableEl) {
          editableEl.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true }));
          editableEl.dispatchEvent(new Event('change', { bubbles: true }));
        }
      }
    }

    // ── Helpers ────────────────────────────────────────────────────────────────
    /**
     * Returns the currently selected text. window.getSelection() is empty for
     * selections inside <input>/<textarea> in Chrome, so fall back to the focused
     * element's selectionStart/End range.
     */
    function getSelectedText(): string {
      const text = window.getSelection()?.toString().trim() || '';
      if (text.length > 0) return text;
      const el = (document.activeElement ?? targetElement) as Element | null;
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
        const { selectionStart, selectionEnd, value } = el;
        if (selectionStart !== null && selectionEnd !== null && selectionEnd > selectionStart) {
          return value.slice(selectionStart, selectionEnd).trim();
        }
      }
      return '';
    }


    /**
     * Returns true for inputs, textareas and contenteditable elements.
     */
    function isEditableElement(el: Element): boolean {
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) return true;
      if ((el as HTMLElement).isContentEditable) return true;
      return false;
    }

    /**
     * Picks the best viewport position for the overlay: selection rect, target element,
     * last selection or mouse.
     */
    function getSelectionPosition(): { top: number; left: number } {
      const selection = window.getSelection();
      if (selection && selection.rangeCount > 0) {
        const rect = selection.getRangeAt(0).getBoundingClientRect();
        // Selections inside <textarea>/<input> (e.g. GitHub PR review comments)
        // yield an empty rect at 0,0 — fall back to the editable element itself.
        if (rect.width > 0 || rect.height > 0) {
          return clampPosition(rect.bottom + 8, rect.left, window.innerWidth, window.innerHeight);
        }
      }
      if (targetElement) {
        const rect = targetElement.getBoundingClientRect();
        if (rect.width > 0 || rect.height > 0) {
          return clampPosition(rect.bottom + 8, rect.left, window.innerWidth, window.innerHeight);
        }
      }
      if (lastSelectionRect) {
        return clampPosition(lastSelectionRect.bottom + 8, lastSelectionRect.left, window.innerWidth, window.innerHeight);
      }
      if (lastMousePosition.x || lastMousePosition.y) {
        return clampPosition(lastMousePosition.y + 12, lastMousePosition.x, window.innerWidth, window.innerHeight);
      }
      return { top: 100, left: 100 };
    }

    /**
     * Injects the overlay's keyframes and scrollbar styles into the page once.
     */
    function injectStyles() {
      if (document.getElementById('ai-writer-styles')) return;
      const style = document.createElement('style');
      style.id = 'ai-writer-styles';
      style.textContent = `
        @keyframes aiWriterSlideIn {
          from { opacity: 0; transform: translateY(-6px) scale(0.98); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes aiPulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50%       { opacity: 0.4; transform: scale(0.7); }
        }
        #ai-writer-overlay ::-webkit-scrollbar { width: 4px; }
        #ai-writer-overlay ::-webkit-scrollbar-track { background: transparent; }
        #ai-writer-overlay ::-webkit-scrollbar-thumb { background: #2a2a2a; border-radius: 4px; }
      `;
      document.head.appendChild(style);
    }
  },
});
