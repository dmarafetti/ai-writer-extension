import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';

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
    <div style={{
      width: 260,
      background: '#0a0a0a',
      color: '#e0e0e0',
      fontFamily: 'system-ui, -apple-system, sans-serif',
      padding: 0,
    }}>
      {/* Header */}
      <div style={{
        padding: '14px 16px 12px',
        borderBottom: '1px solid #1a1a1a',
        display: 'flex', alignItems: 'center', gap: 10,
      }}>
        <div style={{
          width: 28, height: 28,
          background: 'linear-gradient(135deg, #7c6bff, #a78bfa)',
          borderRadius: 8,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 14,
        }}>✦</div>
        <div>
          <div style={{ fontSize: 14, fontWeight: 700, color: '#fff', letterSpacing: '-0.01em' }}>AI Writer</div>
          <div style={{ fontSize: 10, color: '#555' }}>Writing assistant</div>
        </div>
      </div>

      {/* Status */}
      <div style={{ padding: '12px 16px', borderBottom: '1px solid #111' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{
            width: 7, height: 7, borderRadius: '50%',
            background: hasKey === null ? '#555' : hasKey ? '#4ade80' : '#f87171',
          }} />
          <span style={{ fontSize: 12, color: '#888' }}>
            {hasKey === null ? 'Loading...' : hasKey ? `${provider === 'anthropic' ? 'Claude' : 'OpenAI'} connected` : 'No API key'}
          </span>
        </div>
        {hasKey && model && (
          <div style={{ marginTop: 4, fontSize: 11, color: '#444', paddingLeft: 15 }}>{model}</div>
        )}
      </div>

      {/* Quick actions */}
      <div style={{ padding: '10px 16px', borderBottom: '1px solid #111' }}>
        <div style={{ fontSize: 10, color: '#444', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 8 }}>
          How to use
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <Tip icon="→" text="Select text in any field" />
          <Tip icon="→" text="Right click → AI Writer" />
          <Tip icon="→" text="Or press ⌘⇧U for a quick improve" />
        </div>
      </div>

      {/* Open settings */}
      <div style={{ padding: '10px 16px' }}>
        <button
          onClick={() => chrome.runtime.openOptionsPage()}
          style={{
            width: '100%',
            background: hasKey ? '#141414' : 'linear-gradient(135deg, #7c6bff22, #a78bfa22)',
            border: `1px solid ${hasKey ? '#222' : '#7c6bff44'}`,
            borderRadius: 8,
            padding: '9px 14px',
            color: hasKey ? '#888' : '#a78bfa',
            cursor: 'pointer',
            fontSize: 12,
            fontWeight: 500,
            transition: 'all 0.15s',
          }}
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
    <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
      <span style={{ fontSize: 11, color: '#7c6bff', flexShrink: 0 }}>{icon}</span>
      <span style={{ fontSize: 11, color: '#666', lineHeight: 1.4 }}>{text}</span>
    </div>
  );
}

const root = createRoot(document.getElementById('root')!);
root.render(<Popup />);
