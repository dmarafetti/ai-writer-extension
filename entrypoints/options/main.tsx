import React, { useState, useEffect, useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import { DEFAULT_PROMPTS } from '../../lib/prompts';

// ── Types ──────────────────────────────────────────────────────────────────────
/**
 * Supported AI providers.
 */
type Provider = 'anthropic' | 'openai';

/**
 * User settings persisted in chrome.storage.sync.
 */
interface Settings {
  provider: Provider;
  apiKey: string;
  model: string;
  customPrompts: Record<string, string>;
}

/**
 * Anthropic models offered in the model selector.
 */
const ANTHROPIC_MODELS = [
  { value: 'claude-sonnet-4-20250514', label: 'Claude Sonnet 4 (recommended)' },
  { value: 'claude-opus-4-5', label: 'Claude Opus 4.5 (most capable)' },
  { value: 'claude-haiku-4-5-20251001', label: 'Claude Haiku 4.5 (fastest)' },
];

/**
 * OpenAI models offered in the model selector.
 */
const OPENAI_MODELS = [
  { value: 'gpt-5.6-sol', label: 'GPT-5.6 Sol (recommended)' },
  { value: 'gpt-4o', label: 'GPT-4o' },
  { value: 'gpt-4o-mini', label: 'GPT-4o Mini (fast)' },
  { value: 'gpt-4-turbo', label: 'GPT-4 Turbo' },
];

/**
 * Actions whose prompts can be customized in the Prompts tab.
 */
const ACTIONS = [
  { id: 'fix_grammar', label: '✏️ Fix grammar' },
  { id: 'improve', label: '✨ Improve writing' },
  { id: 'shorten', label: '✂️ Shorten' },
  { id: 'formal', label: '👔 Formal tone' },
  { id: 'casual', label: '😊 Casual tone' },
  { id: 'translate_en', label: '🌐 Translate to English' },
  { id: 'translate_es', label: '🌐 Translate to Spanish' },
];

// ── Main Options Component ────────────────────────────────────────────────────
/**
 * Root component of the options page. Renders two tabs: "General", where the user picks
 * the AI provider, enters the API key, selects a model and can test the connection; and
 * "Prompts", where each action's prompt can be customized (defaults are shown pre-filled).
 * Settings are loaded from chrome.storage.sync on mount and persisted with Save.
 */
export default function Options() {
  const [settings, setSettings] = useState<Settings>({
    provider: 'anthropic',
    apiKey: '',
    model: 'claude-sonnet-4-20250514',
    customPrompts: {},
  });
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; msg: string } | null>(null);
  const [activeTab, setActiveTab] = useState<'general' | 'prompts'>('general');
  const [showKey, setShowKey] = useState(false);

  useEffect(() => {
    chrome.storage.sync.get(['provider', 'apiKey', 'model', 'customPrompts'], (data: Partial<Settings>) => {
      // The API key lives in storage.local (not synced to the Google account);
      // fall back to the sync copy for keys saved by older versions.
      chrome.storage.local.get('apiKey', (local: { apiKey?: string }) => {
        setSettings((prev) => ({
          ...prev,
          ...(data.provider && { provider: data.provider }),
          ...(data.model && { model: data.model }),
          ...(data.customPrompts && { customPrompts: data.customPrompts }),
          ...((local.apiKey || data.apiKey) && { apiKey: local.apiKey || data.apiKey }),
        }));
      });
    });
  }, []);

  /**
   * Persists settings to chrome.storage.sync, dropping prompts equal to the defaults.
   */
  const handleSave = useCallback(() => {
    setSaveError(null);
    // Only persist prompts that actually differ from the defaults, so
    // future default updates still reach users who didn't customize.
    const customPrompts = Object.fromEntries(
      Object.entries(settings.customPrompts).filter(
        ([id, prompt]) => prompt.trim() && prompt.trim() !== DEFAULT_PROMPTS[id]?.trim()
      )
    );
    const { apiKey, ...syncable } = settings;
    // API key goes to storage.local (secrets shouldn't sync); also drop any
    // legacy copy from sync. Everything else stays in sync.
    chrome.storage.local.set({ apiKey }, () => {
      if (chrome.runtime.lastError) {
        setSaveError(chrome.runtime.lastError.message || 'Could not save the API key.');
        return;
      }
      chrome.storage.sync.remove('apiKey');
      chrome.storage.sync.set({ ...syncable, customPrompts }, () => {
        if (chrome.runtime.lastError) {
          // Most common cause: a custom prompt pushed customPrompts over the
          // 8KB-per-item sync quota.
          setSaveError(chrome.runtime.lastError.message || 'Could not save the settings.');
          return;
        }
        setSaved(true);
        setTimeout(() => setSaved(false), 2000);
      });
    });
  }, [settings]);

  /**
   * Sends a test request through the background worker to validate the API key.
   */
  const handleTest = useCallback(async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const response = await new Promise<any>((resolve) => {
        chrome.runtime.sendMessage(
          {
            type: 'AI_WRITER_PROCESS',
            text: 'Hello world',
            action: 'fix_grammar',
            // Test what's currently in the form, not what was last saved.
            settingsOverride: {
              provider: settings.provider,
              apiKey: settings.apiKey,
              model: settings.model,
            },
          },
          resolve
        );
      });
      if (response?.success) {
        setTestResult({ ok: true, msg: `✓ Connection successful. Response: "${response.suggestions[0]}"` });
      } else {
        setTestResult({ ok: false, msg: response?.error || 'Unknown error' });
      }
    } catch (e: any) {
      setTestResult({ ok: false, msg: e.message });
    } finally {
      setTesting(false);
    }
  }, []);

  /**
   * Model list for the currently selected provider.
   */
  const models = settings.provider === 'anthropic' ? ANTHROPIC_MODELS : OPENAI_MODELS;

  return (
    <div style={{
      width: 640,
      background: '#0d1117',
      color: '#c9d1d9',
      fontFamily: 'system-ui, -apple-system, sans-serif',
    }}>
      {/* Header */}
      <div style={{
        borderBottom: '1px solid #21262d',
        padding: '16px 24px',
        display: 'flex',
        alignItems: 'center',
        gap: '14px',
        background: '#161b22',
      }}>
        <div style={{
          width: 36, height: 36,
          background: 'linear-gradient(135deg, #1f6feb, #388bfd)',
          borderRadius: 10,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 18,
        }}>✦</div>
        <div>
          <div style={{ fontFamily: 'system-ui, sans-serif', fontSize: 18, fontWeight: 700, color: '#fff', letterSpacing: '-0.02em' }}>
            AI Writer
          </div>
          <div style={{ fontSize: 11, color: '#8b949e', fontFamily: 'system-ui, sans-serif' }}>
            Extension settings
          </div>
        </div>
      </div>

      <div style={{ padding: '20px 24px 24px' }}>
        {/* Tabs */}
        <div style={{ display: 'flex', gap: 4, marginBottom: 28, background: '#161b22', border: '1px solid #21262d', borderRadius: 8, padding: 4, width: 'fit-content' }}>
          {(['general', 'prompts'] as const).map((tab) => (
            <button key={tab} onClick={() => setActiveTab(tab)} style={{
              padding: '6px 18px',
              background: activeTab === tab ? '#21262d' : 'transparent',
              border: activeTab === tab ? '1px solid #30363d' : '1px solid transparent',
              borderRadius: 6,
              color: activeTab === tab ? '#c9d1d9' : '#8b949e',
              cursor: 'pointer',
              fontSize: 12,
              fontFamily: 'system-ui, sans-serif',
              fontWeight: activeTab === tab ? 500 : 400,
              transition: 'all 0.15s',
            }}>
              {tab === 'general' ? '⚙️ General' : '📝 Prompts'}
            </button>
          ))}
        </div>

        {activeTab === 'general' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {/* Provider */}
            <Section title="AI provider">
              <div style={{ display: 'flex', gap: 10 }}>
                {(['anthropic', 'openai'] as Provider[]).map((p) => (
                  <ProviderCard
                    key={p}
                    provider={p}
                    selected={settings.provider === p}
                    onClick={() => setSettings((s) => ({
                      ...s,
                      provider: p,
                      model: p === 'anthropic' ? 'claude-sonnet-4-20250514' : 'gpt-5.6-sol',
                      apiKey: '',
                    }))}
                  />
                ))}
              </div>
            </Section>

            {/* API Key */}
            <Section title="API Key">
              <div style={{ position: 'relative' }}>
                <input
                  type={showKey ? 'text' : 'password'}
                  value={settings.apiKey}
                  onChange={(e) => setSettings((s) => ({ ...s, apiKey: e.target.value }))}
                  placeholder={settings.provider === 'anthropic' ? 'sk-ant-...' : 'sk-...'}
                  style={inputStyle}
                />
                <button onClick={() => setShowKey(!showKey)} style={{
                  position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
                  background: 'none', border: 'none', cursor: 'pointer', color: '#8b949e', fontSize: 14,
                }}>
                  {showKey ? '🙈' : '👁'}
                </button>
              </div>
              <div style={{ marginTop: 6, fontSize: 11, color: '#8b949e', fontFamily: 'system-ui, sans-serif' }}>
                {settings.provider === 'anthropic'
                  ? '→ console.anthropic.com'
                  : '→ platform.openai.com/api-keys'}
              </div>
            </Section>

            {/* Model */}
            <Section title="Model">
              <select
                value={settings.model}
                onChange={(e) => setSettings((s) => ({ ...s, model: e.target.value }))}
                style={{ ...inputStyle, cursor: 'pointer' }}
              >
                {models.map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
            </Section>

            {/* Shortcut info */}
            <Section title="Keyboard shortcuts">
              <div style={{ background: '#161b22', border: '1px solid #21262d', borderRadius: 8, padding: '12px 14px', fontFamily: 'system-ui, sans-serif' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <span style={{ fontSize: 12, color: '#8b949e' }}>Improve selected text</span>
                  <Kbd keys={['⌘', 'Shift', 'U']} />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 12, color: '#8b949e' }}>Actions menu</span>
                  <Kbd keys={['Right click', '→ AI Writer']} />
                </div>
              </div>
            </Section>

            {/* Test connection */}
            <Section title="Test connection">
              <button onClick={handleTest} disabled={testing || !settings.apiKey} style={{
                ...btnStyle,
                opacity: (testing || !settings.apiKey) ? 0.4 : 1,
                cursor: (testing || !settings.apiKey) ? 'not-allowed' : 'pointer',
              }}>
                {testing ? '⏳ Testing...' : '🔌 Test connection'}
              </button>
              {testResult && (
                <div style={{
                  marginTop: 10, padding: '10px 12px', borderRadius: 8,
                  background: testResult.ok ? 'rgba(46,160,67,0.15)' : 'rgba(248,81,73,0.15)',
                  border: `1px solid ${testResult.ok ? 'rgba(46,160,67,0.4)' : 'rgba(248,81,73,0.4)'}`,
                  fontSize: 12, color: testResult.ok ? '#3fb950' : '#f85149',
                  fontFamily: 'system-ui, sans-serif',
                }}>
                  {testResult.msg}
                </div>
              )}
            </Section>
          </div>
        )}

        {activeTab === 'prompts' && (
          <div>
            <div style={{ marginBottom: 16, fontSize: 12, color: '#8b949e', fontFamily: 'system-ui, sans-serif', lineHeight: 1.6 }}>
              Customize the prompts for each action. Use <code style={{ background: '#161b22', border: '1px solid #30363d', padding: '1px 5px', borderRadius: 4, color: '#79c0ff' }}>{'{{text}}'}</code> to insert the selected text.
              <br />Defaults are shown below — edit a prompt to customize it; clearing a field restores the default.
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {ACTIONS.map((action) => (
                <div key={action.id}>
                  <label style={{ display: 'block', fontSize: 12, color: '#8b949e', marginBottom: 6, fontFamily: 'system-ui, sans-serif' }}>
                    {action.label}
                  </label>
                  <textarea
                    value={settings.customPrompts[action.id] ?? DEFAULT_PROMPTS[action.id]}
                    onChange={(e) => setSettings((s) => ({
                      ...s,
                      customPrompts: { ...s.customPrompts, [action.id]: e.target.value },
                    }))}
                    placeholder="Add custom prompt"
                    rows={3}
                    style={{
                      ...inputStyle,
                      resize: 'vertical',
                      minHeight: 72,
                      lineHeight: 1.5,
                    }}
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Save button */}
        <div style={{ marginTop: 28, display: 'flex', gap: 10, alignItems: 'center' }}>
          <button onClick={handleSave} style={{
            ...btnStyle,
            background: '#238636',
            border: '1px solid rgba(240,246,252,0.1)',
            color: '#fff',
            fontWeight: 600,
          }}>
            {saved ? '✓ Saved' : 'Save changes'}
          </button>
          {saveError && (
            <span style={{ fontSize: 12, color: '#f85149' }}>⚠️ {saveError}</span>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Sub-components ────────────────────────────────────────────────────────────
/**
 * Layout wrapper that renders an uppercase section title above its children. Used to
 * group each block of related settings in the General tab.
 *
 * @param title    Uppercase label shown above the content.
 * @param children Controls that belong to the section.
 */
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div style={{ fontSize: 11, color: '#8b949e', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 10 }}>
        {title}
      </div>
      {children}
    </div>
  );
}

/**
 * Clickable card showing a provider's logo mark, name and model family. Highlights with
 * a blue border when selected; clicking it switches the provider and resets model/key.
 *
 * @param provider Which provider the card represents ('anthropic' | 'openai').
 * @param selected Whether this provider is the currently chosen one.
 * @param onClick  Called when the user picks this card.
 */
function ProviderCard({ provider, selected, onClick }: { provider: Provider; selected: boolean; onClick: () => void }) {
  const info = {
    anthropic: { emoji: '◆', name: 'Anthropic', sub: 'Claude models' },
    openai: { emoji: '○', name: 'OpenAI', sub: 'GPT models' },
  }[provider];

  return (
    <button onClick={onClick} style={{
      flex: 1, padding: '14px 16px',
      background: selected ? '#161b22' : '#0d1117',
      border: `1px solid ${selected ? '#1f6feb' : '#30363d'}`,
      borderRadius: 10, cursor: 'pointer', textAlign: 'left',
      transition: 'all 0.15s',
      boxShadow: selected ? '0 0 0 1px rgba(31,111,235,0.4)' : 'none',
    }}>
      <div style={{ fontSize: 20, marginBottom: 6, color: selected ? '#58a6ff' : '#8b949e' }}>{info.emoji}</div>
      <div style={{ fontFamily: 'system-ui, sans-serif', fontSize: 13, fontWeight: 600, color: selected ? '#c9d1d9' : '#8b949e' }}>{info.name}</div>
      <div style={{ fontFamily: 'system-ui, sans-serif', fontSize: 11, color: '#8b949e', marginTop: 2 }}>{info.sub}</div>
    </button>
  );
}

/**
 * Renders a keyboard shortcut as a row of <kbd> key caps joined by "+" separators
 * (text entries like "Right click" are shown without the separator).
 *
 * @param keys Key names to display, in order (e.g. ['⌘', 'Shift', 'A']).
 */
function Kbd({ keys }: { keys: string[] }) {
  return (
    <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
      {keys.map((k, i) => (
        <React.Fragment key={i}>
          <kbd style={{
            background: '#161b22', border: '1px solid #30363d', borderBottom: '2px solid #30363d', borderRadius: 4,
            padding: '2px 7px', fontSize: 11, color: '#c9d1d9',
            fontFamily: 'system-ui, sans-serif',
          }}>{k}</kbd>
          {i < keys.length - 1 && k !== 'Right click' && (
            <span style={{ color: '#484f58', fontSize: 10 }}>+</span>
          )}
        </React.Fragment>
      ))}
    </div>
  );
}

// ── Shared styles ─────────────────────────────────────────────────────────────
/**
 * Base style for text inputs, selects and textareas.
 */
const inputStyle: React.CSSProperties = {
  width: '100%',
  background: '#0d1117',
  border: '1px solid #30363d',
  borderRadius: 8,
  padding: '10px 12px',
  color: '#c9d1d9',
  fontSize: 13,
  fontFamily: 'ui-monospace, SFMono-Regular, monospace',
  outline: 'none',
  boxSizing: 'border-box',
  transition: 'border-color 0.15s',
};

/**
 * Base style for buttons.
 */
const btnStyle: React.CSSProperties = {
  background: '#21262d',
  border: '1px solid #30363d',
  borderRadius: 8,
  padding: '9px 18px',
  color: '#c9d1d9',
  cursor: 'pointer',
  fontSize: 13,
  fontFamily: 'system-ui, sans-serif',
  transition: 'all 0.15s',
};

// ── Mount ─────────────────────────────────────────────────────────────────────
const root = createRoot(document.getElementById('root')!);
root.render(<Options />);
