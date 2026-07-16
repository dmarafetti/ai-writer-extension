import React, { useState, useEffect, useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import { DEFAULT_PROMPTS } from '../../lib/prompts';
import '../../assets/tailwind.css';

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

// ── Shared styles ─────────────────────────────────────────────────────────────
/**
 * Base classes for text inputs, selects and textareas.
 */
const inputClass =
  'w-full box-border rounded-lg border border-edge-strong bg-canvas px-3 py-2.5 font-mono text-[13px] text-fg outline-none transition-colors focus:border-accent-deep';

/**
 * Base classes for buttons.
 */
const btnClass =
  'cursor-pointer rounded-lg border border-edge-strong bg-raised px-4.5 py-2.5 font-sans text-[13px] text-fg transition-all';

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
      const response = await chrome.runtime.sendMessage({
        type: 'AI_WRITER_PROCESS',
        text: 'Hello world',
        action: 'fix_grammar',
        // Test what's currently in the form, not what was last saved.
        settingsOverride: {
          provider: settings.provider,
          apiKey: settings.apiKey,
          model: settings.model,
        },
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
    <div className="w-[640px] bg-canvas font-sans text-fg">
      {/* Header */}
      <div className="flex items-center gap-3.5 border-b border-edge bg-surface px-6 py-4">
        <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-gradient-to-br from-accent-deep to-[#388bfd] text-lg">
          ✦
        </div>
        <div>
          <div className="text-lg font-bold tracking-tight text-white">AI Writing Assistant</div>
          <div className="text-[11px] text-muted">Extension settings</div>
        </div>
      </div>

      <div className="px-6 pb-6 pt-5">
        {/* Tabs */}
        <div className="mb-7 flex w-fit gap-1 rounded-lg border border-edge bg-surface p-1">
          {(['general', 'prompts'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`cursor-pointer rounded-md border px-4.5 py-1.5 text-xs transition-all ${
                activeTab === tab
                  ? 'border-edge-strong bg-raised font-medium text-fg'
                  : 'border-transparent text-muted'
              }`}
            >
              {tab === 'general' ? '⚙️ General' : '📝 Prompts'}
            </button>
          ))}
        </div>

        {activeTab === 'general' && (
          <div className="flex flex-col gap-5">
            {/* Provider */}
            <Section title="AI provider">
              <div className="flex gap-2.5">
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
              <div className="relative">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={settings.apiKey}
                  onChange={(e) => setSettings((s) => ({ ...s, apiKey: e.target.value }))}
                  placeholder={settings.provider === 'anthropic' ? 'sk-ant-...' : 'sk-...'}
                  className={inputClass}
                />
                <button
                  onClick={() => setShowKey(!showKey)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer border-none bg-transparent text-sm text-muted"
                >
                  {showKey ? '🙈' : '👁'}
                </button>
              </div>
              <div className="mt-1.5 text-[11px] text-muted">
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
                className={`${inputClass} cursor-pointer`}
              >
                {models.map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
            </Section>

            {/* Shortcut info */}
            <Section title="Keyboard shortcuts">
              <div className="rounded-lg border border-edge bg-surface px-3.5 py-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs text-muted">Improve selected text</span>
                  <Kbd keys={['⌘', 'Shift', 'U']} />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted">Actions menu</span>
                  <Kbd keys={['Right click', '→ AI Writing Assistant']} />
                </div>
              </div>
            </Section>

            {/* Test connection */}
            <Section title="Test connection">
              <button
                onClick={handleTest}
                disabled={testing || !settings.apiKey}
                className={`${btnClass} disabled:cursor-not-allowed disabled:opacity-40`}
              >
                {testing ? '⏳ Testing...' : '🔌 Test connection'}
              </button>
              {testResult && (
                <div
                  className={`mt-2.5 rounded-lg border px-3 py-2.5 text-xs ${
                    testResult.ok
                      ? 'border-success/40 bg-success/15 text-success'
                      : 'border-danger/40 bg-danger/15 text-danger'
                  }`}
                >
                  {testResult.msg}
                </div>
              )}
            </Section>
          </div>
        )}

        {activeTab === 'prompts' && (
          <div>
            <div className="mb-4 text-xs leading-relaxed text-muted">
              Customize the prompts for each action. Use{' '}
              <code className="rounded border border-edge-strong bg-surface px-1 py-px text-accent-soft">
                {'{{text}}'}
              </code>{' '}
              to insert the selected text.
              <br />
              Defaults are shown below — edit a prompt to customize it; clearing a field restores the default.
            </div>
            <div className="flex flex-col gap-3.5">
              {ACTIONS.map((action) => (
                <div key={action.id}>
                  <label className="mb-1.5 block text-xs text-muted">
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
                    className={`${inputClass} min-h-[72px] resize-y leading-normal`}
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Save button */}
        <div className="mt-7 flex items-center gap-2.5">
          <button
            onClick={handleSave}
            className={`${btnClass} border-white/10 bg-success-deep font-semibold text-white`}
          >
            {saved ? '✓ Saved' : 'Save changes'}
          </button>
          {saveError && <span className="text-xs text-danger">⚠️ {saveError}</span>}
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
      <div className="mb-2.5 text-[11px] uppercase tracking-wider text-muted">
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
    <button
      onClick={onClick}
      className={`flex-1 cursor-pointer rounded-[10px] border p-4 text-left transition-all ${
        selected
          ? 'border-accent-deep bg-surface shadow-[0_0_0_1px_rgba(31,111,235,0.4)]'
          : 'border-edge-strong bg-canvas'
      }`}
    >
      <div className={`mb-1.5 text-xl ${selected ? 'text-accent' : 'text-muted'}`}>{info.emoji}</div>
      <div className={`text-[13px] font-semibold ${selected ? 'text-fg' : 'text-muted'}`}>{info.name}</div>
      <div className="mt-0.5 text-[11px] text-muted">{info.sub}</div>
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
    <div className="flex items-center gap-1">
      {keys.map((k, i) => (
        <React.Fragment key={i}>
          <kbd className="rounded border border-edge-strong border-b-2 bg-surface px-[7px] py-0.5 font-sans text-[11px] text-fg">
            {k}
          </kbd>
          {i < keys.length - 1 && k !== 'Right click' && (
            <span className="text-[10px] text-faint">+</span>
          )}
        </React.Fragment>
      ))}
    </div>
  );
}

// ── Mount ─────────────────────────────────────────────────────────────────────
const root = createRoot(document.getElementById('root')!);
root.render(<Options />);
