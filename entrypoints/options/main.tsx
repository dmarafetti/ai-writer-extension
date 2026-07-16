import React, { useState, useEffect, useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Alert,
  Button,
  Input,
  Kbd,
  Label,
  ListBox,
  Radio,
  RadioGroup,
  Select,
  Spinner,
  Tabs,
  TextArea,
  TextField,
} from '@heroui/react';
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
      <div className="p-6">
        <Tabs defaultSelectedKey="general">
          <Tabs.ListContainer className="mb-7">
            <Tabs.List aria-label="Settings sections">
              <Tabs.Tab id="general">
                ⚙️ General
                <Tabs.Indicator />
              </Tabs.Tab>
              <Tabs.Tab id="prompts">
                📝 Prompts
                <Tabs.Indicator />
              </Tabs.Tab>
            </Tabs.List>
          </Tabs.ListContainer>

          <Tabs.Panel id="general">
            <div className="flex flex-col gap-5">
              {/* Provider */}
              <Section title="AI provider">
                <RadioGroup
                  aria-label="AI provider"
                  orientation="horizontal"
                  value={settings.provider}
                  onChange={(value) => {
                    const p = value as Provider;
                    setSettings((s) => ({
                      ...s,
                      provider: p,
                      model: p === 'anthropic' ? 'claude-sonnet-4-20250514' : 'gpt-5.6-sol',
                      apiKey: '',
                    }));
                  }}
                  className="w-full"
                >
                  <div className="flex w-full gap-2.5">
                    {(['anthropic', 'openai'] as Provider[]).map((p) => (
                      <ProviderCard key={p} provider={p} selected={settings.provider === p} />
                    ))}
                  </div>
                </RadioGroup>
              </Section>

              {/* API Key */}
              <Section title="API Key">
                <div className="relative">
                  <TextField
                    aria-label="API Key"
                    type={showKey ? 'text' : 'password'}
                    value={settings.apiKey}
                    onChange={(apiKey) => setSettings((s) => ({ ...s, apiKey }))}
                    fullWidth
                  >
                    <Input
                      placeholder={settings.provider === 'anthropic' ? 'sk-ant-...' : 'sk-...'}
                      className="pr-10 font-mono text-[13px]"
                    />
                  </TextField>
                  <Button
                    variant="ghost"
                    size="sm"
                    isIconOnly
                    aria-label={showKey ? 'Hide API key' : 'Show API key'}
                    onPress={() => setShowKey(!showKey)}
                    className="absolute right-1 top-1/2 -translate-y-1/2"
                  >
                    {showKey ? '🙈' : '👁'}
                  </Button>
                </div>
                <div className="mt-1.5 text-[11px] text-muted">
                  {settings.provider === 'anthropic'
                    ? '→ console.anthropic.com'
                    : '→ platform.openai.com/api-keys'}
                </div>
              </Section>

              {/* Model */}
              <Section title="Model">
                <Select
                  aria-label="Model"
                  fullWidth
                  value={settings.model}
                  onChange={(value) => {
                    if (typeof value === 'string') {
                      setSettings((s) => ({ ...s, model: value }));
                    }
                  }}
                >
                  <Select.Trigger>
                    <Select.Value />
                    <Select.Indicator />
                  </Select.Trigger>
                  <Select.Popover>
                    <ListBox>
                      {models.map((m) => (
                        <ListBox.Item key={m.value} id={m.value} textValue={m.label}>
                          {m.label}
                          <ListBox.ItemIndicator />
                        </ListBox.Item>
                      ))}
                    </ListBox>
                  </Select.Popover>
                </Select>
              </Section>

              {/* Shortcut info */}
              <Section title="Keyboard shortcuts">
                <div className="rounded-lg border border-edge bg-surface px-3.5 py-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs text-muted">Improve selected text</span>
                    <Kbd>
                      <Kbd.Abbr keyValue="command" />
                      <Kbd.Abbr keyValue="shift" />
                      <Kbd.Content>U</Kbd.Content>
                    </Kbd>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted">Actions menu</span>
                    <div className="flex items-center gap-1">
                      <Kbd>
                        <Kbd.Content>Right click</Kbd.Content>
                      </Kbd>
                      <Kbd>
                        <Kbd.Content>→ AI Writing Assistant</Kbd.Content>
                      </Kbd>
                    </div>
                  </div>
                </div>
              </Section>

              {/* Test connection */}
              <Section title="Test connection">
                <Button
                  variant="secondary"
                  onPress={handleTest}
                  isDisabled={testing || !settings.apiKey}
                  isPending={testing}
                >
                  {({ isPending }) => (
                    <>
                      {isPending && <Spinner color="current" size="sm" />}
                      {isPending ? 'Testing...' : '🔌 Test connection'}
                    </>
                  )}
                </Button>
                {testResult && (
                  <Alert status={testResult.ok ? 'success' : 'danger'} className="mt-2.5">
                    <Alert.Indicator />
                    <Alert.Content>
                      <Alert.Description>{testResult.msg}</Alert.Description>
                    </Alert.Content>
                  </Alert>
                )}
              </Section>
            </div>
          </Tabs.Panel>

          <Tabs.Panel id="prompts">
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
                <TextField
                  key={action.id}
                  fullWidth
                  value={settings.customPrompts[action.id] ?? DEFAULT_PROMPTS[action.id]}
                  onChange={(prompt) => setSettings((s) => ({
                    ...s,
                    customPrompts: { ...s.customPrompts, [action.id]: prompt },
                  }))}
                >
                  <Label>{action.label}</Label>
                  <TextArea
                    rows={3}
                    placeholder="Add custom prompt"
                    className="min-h-[72px] font-mono text-[13px] leading-normal"
                    style={{ resize: 'vertical' }}
                  />
                </TextField>
              ))}
            </div>
          </Tabs.Panel>
        </Tabs>

        {/* Save button */}
        <div className="mt-7 flex items-center gap-2.5">
          <Button variant="primary" onPress={handleSave}>
            {saved ? '✓ Saved' : 'Save changes'}
          </Button>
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
 * Radio styled as a clickable card showing a provider's logo mark, name and model family.
 * Highlights with a blue border when selected; selecting it switches the provider and
 * resets model/key (handled by the parent RadioGroup's onChange).
 *
 * @param provider Which provider the card represents ('anthropic' | 'openai').
 * @param selected Whether this provider is the currently chosen one.
 */
function ProviderCard({ provider, selected }: { provider: Provider; selected: boolean }) {
  const info = {
    anthropic: { emoji: '◆', name: 'Anthropic', sub: 'Claude models' },
    openai: { emoji: '○', name: 'OpenAI', sub: 'GPT models' },
  }[provider];

  return (
    <Radio
      value={provider}
      className={`flex-1 cursor-pointer rounded-[10px] border p-4 transition-all ${
        selected
          ? 'border-accent-deep bg-surface shadow-[0_0_0_1px_rgba(31,111,235,0.4)]'
          : 'border-edge-strong bg-canvas'
      }`}
    >
      <Radio.Content className="block text-left">
        <div className={`mb-1.5 text-xl ${selected ? 'text-accent' : 'text-muted'}`}>{info.emoji}</div>
        <div className={`text-[13px] font-semibold ${selected ? 'text-fg' : 'text-muted'}`}>{info.name}</div>
        <div className="mt-0.5 text-[11px] text-muted">{info.sub}</div>
      </Radio.Content>
    </Radio>
  );
}

// ── Mount ─────────────────────────────────────────────────────────────────────
const root = createRoot(document.getElementById('root')!);
root.render(<Options />);
