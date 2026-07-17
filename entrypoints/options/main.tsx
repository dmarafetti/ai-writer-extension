import React, { useState, useEffect, useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Alert,
  Button,
  Card,
  Description,
  Fieldset,
  Form,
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
  const handleSave = useCallback((e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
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
  }, [settings]);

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
                General
                <Tabs.Indicator />
              </Tabs.Tab>
              <Tabs.Tab id="prompts">
                Prompts
                <Tabs.Indicator />
              </Tabs.Tab>
            </Tabs.List>
          </Tabs.ListContainer>

          <Tabs.Panel id="general">
            <Card className="w-full">
              <Card.Header>
                <Card.Title>General</Card.Title>
                <Card.Description>
                  Choose your AI provider, add your API key and pick a model.
                </Card.Description>
              </Card.Header>
              <Form aria-label="General settings" onSubmit={handleSave}>
                <Card.Content className="flex flex-col gap-5">
                  {/* Provider */}
                  <Fieldset>
                    <Fieldset.Legend>AI provider</Fieldset.Legend>
                    <Fieldset.Group>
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
                        <Radio value="anthropic">
                          <Radio.Content>
                            <Radio.Control>
                              <Radio.Indicator />
                            </Radio.Control>
                            Anthropic
                          </Radio.Content>
                          <Description>Claude models</Description>
                        </Radio>
                        <Radio value="openai">
                          <Radio.Content>
                            <Radio.Control>
                              <Radio.Indicator />
                            </Radio.Control>
                            OpenAI
                          </Radio.Content>
                          <Description>GPT models</Description>
                        </Radio>
                      </RadioGroup>
                    </Fieldset.Group>
                  </Fieldset>

                  {/* API Key + Model */}
                  <Fieldset>
                    <Fieldset.Legend>Connection</Fieldset.Legend>
                    <Fieldset.Group>
                      <div className="relative">
                        <TextField
                          type={showKey ? 'text' : 'password'}
                          value={settings.apiKey}
                          onChange={(apiKey) => setSettings((s) => ({ ...s, apiKey }))}
                          fullWidth
                        >
                          <Label>API Key</Label>
                          <Input
                            placeholder={settings.provider === 'anthropic' ? 'sk-ant-...' : 'sk-...'}
                            className="pr-10 font-mono text-[13px]"
                          />
                          <Description>
                            {settings.provider === 'anthropic'
                              ? '→ console.anthropic.com'
                              : '→ platform.openai.com/api-keys'}
                          </Description>
                        </TextField>
                        <Button
                          variant="ghost"
                          size="sm"
                          isIconOnly
                          aria-label={showKey ? 'Hide API key' : 'Show API key'}
                          onPress={() => setShowKey(!showKey)}
                          className="absolute right-1 top-7"
                        >
                          {showKey ? '🙈' : '👁'}
                        </Button>
                      </div>

                      <Select
                        fullWidth
                        value={settings.model}
                        onChange={(value) => {
                          if (typeof value === 'string') {
                            setSettings((s) => ({ ...s, model: value }));
                          }
                        }}
                      >
                        <Label>Model</Label>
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
                    </Fieldset.Group>
                    <Fieldset.Actions>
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
                    </Fieldset.Actions>
                    {testResult && (
                      <Alert status={testResult.ok ? 'success' : 'danger'} className="mt-2.5">
                        <Alert.Indicator />
                        <Alert.Content>
                          <Alert.Description>{testResult.msg}</Alert.Description>
                        </Alert.Content>
                      </Alert>
                    )}
                  </Fieldset>

                  {/* Shortcut info */}
                  <Fieldset>
                    <Fieldset.Legend>Keyboard shortcuts</Fieldset.Legend>
                    <Fieldset.Group>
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
                    </Fieldset.Group>
                  </Fieldset>
                </Card.Content>
                <Card.Footer className="mt-4 flex items-center gap-2.5">
                  <Button variant="primary" type="submit">
                    {saved ? '✓ Saved' : 'Save changes'}
                  </Button>
                  {saveError && <span className="text-xs text-danger">⚠️ {saveError}</span>}
                </Card.Footer>
              </Form>
            </Card>
          </Tabs.Panel>

          <Tabs.Panel id="prompts">
            <Card className="w-full">
              <Card.Header>
                <Card.Title>Prompts</Card.Title>
                <Card.Description>
                  Customize the prompts for each action. Use <code>{'{{text}}'}</code> to insert
                  the selected text. Defaults are shown below — edit a prompt to customize it;
                  clearing a field restores the default.
                </Card.Description>
              </Card.Header>
              <Form aria-label="Prompt settings" onSubmit={handleSave}>
                <Card.Content>
                  <Fieldset>
                    <Fieldset.Legend>Custom prompts</Fieldset.Legend>
                    <Fieldset.Group>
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
                            rows={10}
                            placeholder="Add custom prompt"
                            className="resize-none font-mono text-[13px] leading-normal"
                          />
                          <Description>
                            Characters: {(settings.customPrompts[action.id] ?? DEFAULT_PROMPTS[action.id]).length}
                          </Description>
                        </TextField>
                      ))}
                    </Fieldset.Group>
                  </Fieldset>
                </Card.Content>
                <Card.Footer className="mt-4 flex items-center gap-2.5">
                  <Button variant="primary" type="submit">
                    {saved ? '✓ Saved' : 'Save changes'}
                  </Button>
                  {saveError && <span className="text-xs text-danger">⚠️ {saveError}</span>}
                </Card.Footer>
              </Form>
            </Card>
          </Tabs.Panel>
        </Tabs>
      </div>
    </div>
  );
}

// ── Mount ─────────────────────────────────────────────────────────────────────
const root = createRoot(document.getElementById('root')!);
root.render(<Options />);
