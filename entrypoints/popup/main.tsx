import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../../assets/tailwind.css';

/**
 * Root component of the toolbar popup. Shows a status dot with the configured provider
 * and model (green when an API key is saved, red otherwise), a short "how to use" guide,
 * and a button that opens the options page — highlighted when no API key is set yet.
 */
export default function Popup() {
  /**
   * Whether an API key is configured (null while loading from storage).
   */
  const [hasKey, setHasKey] = useState<boolean | null>(null);
  /**
   * Configured AI provider, used for the status label.
   */
  const [provider, setProvider] = useState('anthropic');
  /**
   * Configured model id, shown under the status.
   */
  const [model, setModel] = useState('');

  useEffect(() => {
    chrome.storage.sync.get(['apiKey', 'provider', 'model'], (data: { apiKey?: string; provider?: string; model?: string }) => {
      setProvider(data.provider || 'anthropic');
      setModel(data.model || '');
      // The API key lives in storage.local; fall back to sync for older versions.
      chrome.storage.local.get('apiKey', (local: { apiKey?: string }) => {
        setHasKey(!!(local.apiKey || data.apiKey));
      });
    });
  }, []);

  return (
    <div className="w-[260px] bg-[#0a0a0a] font-sans text-[#e0e0e0]">
      {/* Header */}
      <div className="flex items-center gap-2.5 border-b border-[#1a1a1a] px-4 pb-3 pt-3.5">
        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-[#7c6bff] to-[#a78bfa] text-sm">
          ✦
        </div>
        <div>
          <div className="text-sm font-bold tracking-tight text-white">AI Writing Assistant</div>
          <div className="text-[10px] text-[#555]">Powered by Claude & GPT</div>
        </div>
      </div>

      {/* Status */}
      <div className="border-b border-[#111] px-4 py-3">
        <div className="flex items-center gap-2">
          <div
            className={`h-[7px] w-[7px] rounded-full ${
              hasKey === null ? 'bg-[#555]' : hasKey ? 'bg-[#4ade80]' : 'bg-[#f87171]'
            }`}
          />
          <span className="text-xs text-[#888]">
            {hasKey === null ? 'Loading...' : hasKey ? `${provider === 'anthropic' ? 'Claude' : 'OpenAI'} connected` : 'No API key'}
          </span>
        </div>
        {hasKey && model && (
          <div className="mt-1 pl-[15px] text-[11px] text-[#444]">{model}</div>
        )}
      </div>

      {/* Quick actions */}
      <div className="border-b border-[#111] px-4 py-2.5">
        <div className="mb-2 text-[10px] uppercase tracking-wide text-[#444]">
          How to use
        </div>
        <div className="flex flex-col gap-1.5">
          <Tip icon="→" text="Select text in any field" />
          <Tip icon="→" text="Right click → AI Writing Assistant" />
          <Tip icon="→" text="Or press ⌘⇧U for a quick improve" />
        </div>
      </div>

      {/* Open settings */}
      <div className="px-4 py-2.5">
        <button
          onClick={() => chrome.runtime.openOptionsPage()}
          className={`w-full cursor-pointer rounded-lg border px-3.5 py-2 text-xs font-medium transition-all ${
            hasKey
              ? 'border-[#222] bg-[#141414] text-[#888]'
              : 'border-[#7c6bff44] bg-gradient-to-br from-[#7c6bff22] to-[#a78bfa22] text-[#a78bfa]'
          }`}
        >
          {hasKey ? '⚙️ Settings' : '⚡ Set up API key'}
        </button>
      </div>
    </div>
  );
}

/**
 * Single row of the "how to use" list: a small accent icon followed by the tip text.
 *
 * @param icon Leading symbol (e.g. an arrow).
 * @param text Tip content.
 */
function Tip({ icon, text }: { icon: string; text: string }) {
  return (
    <div className="flex items-start gap-2">
      <span className="shrink-0 text-[11px] text-[#7c6bff]">{icon}</span>
      <span className="text-[11px] leading-snug text-[#666]">{text}</span>
    </div>
  );
}

const root = createRoot(document.getElementById('root')!);
root.render(<Popup />);
