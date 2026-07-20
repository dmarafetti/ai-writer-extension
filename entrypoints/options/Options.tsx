import React, { useState, useEffect, useCallback } from 'react';
import {
  Alert,
  Button,
  Card,
  Description,
  FieldError,
  Fieldset,
  Form,
  Input,
  InputGroup,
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
import {
  Eye,
  EyeSlash,
  FaceSmile,
  Globe,
  MagicWand,
  Pencil,
  Persons,
  PlugConnection,
  Scissors,
} from '@gravity-ui/icons';
import {
  getDefaultPrompts,
  languageLabel,
  LANGUAGES,
  DEFAULT_MAIN_LANGUAGE,
  DEFAULT_NATIVE_LANGUAGE,
  type LanguageId,
} from '../../lib/prompts';

// ── Types ──────────────────────────────────────────────────────────────────────
/**
 * Supported AI providers.
 */
type Provider = 'anthropic' | 'openai' | 'google';

/**
 * User settings persisted in chrome.storage.sync.
 */
interface Settings {
  provider: Provider;
  apiKey: string;
  model: string;
  customPrompts: Record<string, string>;
  /** Language the user wants writing assistance in (e.g. "Improve English"). */
  mainLanguage: LanguageId;
  /** The user's native language, target of the second translate action. */
  nativeLanguage: LanguageId;
}

/**
 * A model offered in the model selector. Items without a description render
 * as a plain label.
 */
interface ModelOption {
  value: string;
  label: string;
  description?: string;
}

/**
 * Anthropic models offered in the model selector.
 */
const ANTHROPIC_MODELS: ModelOption[] = [
  { value: 'claude-sonnet-4-20250514', label: 'Claude Sonnet 4 (recommended)' },
  { value: 'claude-opus-4-5', label: 'Claude Opus 4.5 (most capable)' },
  { value: 'claude-haiku-4-5-20251001', label: 'Claude Haiku 4.5 (fastest)' },
];

/**
 * OpenAI models offered in the model selector.
 */
const OPENAI_MODELS: ModelOption[] = [
  { value: 'gpt-5.6-sol', label: 'GPT-5.6 Sol', description: 'Frontier model for complex professional work' },
  { value: 'gpt-5.6-terra', label: 'GPT-5.6 Terra', description: 'GPT-5.6 model that balances intelligence and cost' },
  { value: 'gpt-5.6-luna', label: 'GPT-5.6 Luna', description: 'GPT-5.6 model optimized for cost-sensitive workloads' },
  { value: 'gpt-5.5', label: 'GPT-5.5', description: 'A new class of intelligence for coding and professional work' },
  { value: 'gpt-5.5-pro', label: 'GPT-5.5 Pro', description: 'Version of GPT-5.5 that produces smarter and more precise responses' },
  { value: 'gpt-5.4', label: 'GPT-5.4', description: 'A more affordable model for coding and professional work' },
  { value: 'gpt-5.4-pro', label: 'GPT-5.4 Pro', description: 'Version of GPT-5.4 that produces smarter and more precise responses' },
  { value: 'gpt-5.4-mini', label: 'GPT-5.4 mini', description: 'Our strongest mini model yet for coding, computer use, and subagents' },
  { value: 'gpt-5.4-nano', label: 'GPT-5.4 nano', description: 'Our cheapest GPT-5.4-class model for simple high-volume tasks' },
];

/**
 * Gemini models offered in the model selector.
 */
const GOOGLE_MODELS: ModelOption[] = [
  { value: 'gemini-3.5-flash', label: 'Gemini 3.5 Flash (recommended)', description: 'Best price-performance for fast, high-volume tasks' },
  { value: 'gemini-3.1-pro-preview', label: 'Gemini 3.1 Pro', description: 'Most capable model for complex tasks' },
  { value: 'gemini-3.1-flash-lite', label: 'Gemini 3.1 Flash-Lite', description: 'Fastest and most cost-efficient' },
];

/**
 * Model list, API key placeholder, and API key docs link per provider — keyed
 * lookups so the UI works for any number of providers, not just two.
 */
const MODELS_BY_PROVIDER: Record<Provider, ModelOption[]> = {
  anthropic: ANTHROPIC_MODELS,
  openai: OPENAI_MODELS,
  google: GOOGLE_MODELS,
};

const PROVIDER_LABEL: Record<Provider, string> = {
  anthropic: 'Anthropic',
  openai: 'OpenAI',
  google: 'Google',
};

const API_KEY_PLACEHOLDER: Record<Provider, string> = {
  anthropic: 'sk-ant-...',
  openai: 'sk-...',
  google: 'AIza...',
};

const API_KEY_MODEL_PLACEHOLDER: Record<Provider, string> = {
  anthropic: 'claude-...',
  openai: 'gpt-...',
  google: 'gemini-...',
};

const API_KEY_DOCS_LINK: Record<Provider, string> = {
  anthropic: '→ console.anthropic.com',
  openai: '→ platform.openai.com/api-keys',
  google: '→ aistudio.google.com/apikey',
};

/**
 * Sentinel id for the "Custom model" dropdown item. It is never persisted:
 * settings.model always holds the actual model id, and a model id that isn't
 * in the provider's list is what marks the selection as custom.
 */
const CUSTOM_MODEL = 'custom';

/**
 * Default model to select when the user switches to a given provider.
 */
const DEFAULT_MODEL_BY_PROVIDER: Record<Provider, string> = {
  anthropic: 'claude-sonnet-4-20250514',
  openai: 'gpt-5.6-sol',
  google: 'gemini-3.5-flash',
};

/**
 * Actions whose prompts can be customized in the Language tab. The translate
 * actions' labels depend on the selected languages, so they're built per render.
 */
const BASE_ACTIONS = [
  { id: 'fix_grammar', label: 'Fix grammar', Icon: Pencil },
  { id: 'improve', label: 'Improve writing', Icon: MagicWand },
  { id: 'shorten', label: 'Shorten', Icon: Scissors },
  { id: 'formal', label: 'Formal tone', Icon: Persons },
  { id: 'casual', label: 'Casual tone', Icon: FaceSmile },
];

/**
 * The extension shortcut defaults to Command+Shift+U on Mac and Ctrl+Shift+U
 * elsewhere (see wxt.config.ts) — show the right modifier for this platform.
 */
const IS_MAC = /Mac/i.test(navigator.platform);

/**
 * Drops customPrompts entries whose text equals the given defaults. Those are
 * fields the user focused but didn't actually customize; keeping them across a
 * language switch would silently pin the previous language's default prompt.
 */
function pruneDefaultPrompts(
  customPrompts: Record<string, string>,
  defaults: Record<string, string>
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(customPrompts).filter(
      ([id, prompt]) => prompt.trim() && prompt.trim() !== defaults[id]?.trim()
    )
  );
}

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
    mainLanguage: DEFAULT_MAIN_LANGUAGE,
    nativeLanguage: DEFAULT_NATIVE_LANGUAGE,
  });
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; msg: string } | null>(null);
  const [showKey, setShowKey] = useState(false);

  useEffect(() => {
    chrome.storage.sync.get(['provider', 'apiKey', 'model', 'customPrompts', 'mainLanguage', 'nativeLanguage'], (data: Partial<Settings>) => {
      // The API key lives in storage.local (not synced to the Google account);
      // fall back to the sync copy for keys saved by older versions.
      chrome.storage.local.get('apiKey', (local: { apiKey?: string }) => {
        setSettings((prev) => ({
          ...prev,
          ...(data.provider && { provider: data.provider }),
          ...(data.model && { model: data.model }),
          ...(data.customPrompts && { customPrompts: data.customPrompts }),
          ...(data.mainLanguage && { mainLanguage: data.mainLanguage }),
          ...(data.nativeLanguage && { nativeLanguage: data.nativeLanguage }),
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
    // The General form validates these fields inline, but the Language tab's Save
    // also persists the whole settings object while that form is unmounted.
    if (!settings.apiKey.trim()) {
      setSaveError('Enter your API key in the General tab.');
      return;
    }
    if (!settings.model.trim()) {
      setSaveError('Enter a custom model id in the General tab.');
      return;
    }
    // Only persist prompts that actually differ from the defaults, so
    // future default updates still reach users who didn't customize.
    const customPrompts = pruneDefaultPrompts(
      settings.customPrompts,
      getDefaultPrompts(settings.mainLanguage, settings.nativeLanguage)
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
        setTestResult({ ok: true, msg: `Response: "${response.suggestions[0]}"` });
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
   * Model list for the currently selected provider. A saved model that isn't
   * in the list (typed by the user, or removed from the list in an update)
   * shows up as "Custom model" with its id in the text box.
   */
  const models = MODELS_BY_PROVIDER[settings.provider];
  const isCustomModel = !models.some((m) => m.value === settings.model);

  /**
   * Default prompts and action list for the currently selected language pair.
   * The translate actions' labels follow the main/native language dropdowns.
   */
  const defaultPrompts = getDefaultPrompts(settings.mainLanguage, settings.nativeLanguage);
  const actions = [
    ...BASE_ACTIONS,
    { id: 'translate_main', label: `Translate to ${languageLabel(settings.mainLanguage)}`, Icon: Globe },
    { id: 'translate_native', label: `Translate to ${languageLabel(settings.nativeLanguage)}`, Icon: Globe },
  ];

  return (
    <div className="w-[640px] bg-canvas font-sans text-fg">
      <div className="p-6">
        <Tabs defaultSelectedKey="general">
          <Tabs.ListContainer className="mb-4">
            <Tabs.List aria-label="Settings sections">
              <Tabs.Tab id="general">
                General
                <Tabs.Indicator />
              </Tabs.Tab>
              <Tabs.Tab id="language">
                Language
                <Tabs.Indicator />
              </Tabs.Tab>
            </Tabs.List>
          </Tabs.ListContainer>

          <Tabs.Panel id="general">
            <Card className="w-full">
              <Card.Header>
                <Card.Description>
                  Choose your AI provider, add your API key and pick a model.
                </Card.Description>
              </Card.Header>
              <Form aria-label="General settings" onSubmit={handleSave}>
                <Card.Content className="flex flex-col gap-8">
                  {/* Provider */}
                  <Fieldset>
                    <Fieldset.Legend className="mb-4">AI Provider</Fieldset.Legend>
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
                            model: DEFAULT_MODEL_BY_PROVIDER[p],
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
                        <Radio value="google">
                          <Radio.Content>
                            <Radio.Control>
                              <Radio.Indicator />
                            </Radio.Control>
                            Google
                          </Radio.Content>
                          <Description>Gemini models</Description>
                        </Radio>
                      </RadioGroup>
                    </Fieldset.Group>
                  </Fieldset>

                  {/* API Key + Model */}
                  <Fieldset>
                    <Fieldset.Legend className="mb-4">Connection</Fieldset.Legend>
                    <Fieldset.Group>
                      <TextField
                        className="w-full"
                        name="apiKey"
                        isRequired
                        validate={(value) => (value.trim() ? true : 'Enter your API key.')}
                        value={settings.apiKey}
                        onChange={(apiKey) => setSettings((s) => ({ ...s, apiKey }))}
                      >
                        <Label>API Key</Label>
                        <InputGroup fullWidth>
                          <InputGroup.Input
                            className="w-full"
                            type={showKey ? 'text' : 'password'}
                            placeholder={API_KEY_PLACEHOLDER[settings.provider]}
                          />
                          <InputGroup.Suffix className="pr-0">
                            <Button
                              isIconOnly
                              aria-label={showKey ? 'Hide API key' : 'Show API key'}
                              size="sm"
                              variant="ghost"
                              onPress={() => setShowKey(!showKey)}
                            >
                              {showKey ? <Eye className="size-4" /> : <EyeSlash className="size-4" />}
                            </Button>
                          </InputGroup.Suffix>
                        </InputGroup>
                        <Description>
                          {API_KEY_DOCS_LINK[settings.provider]}
                        </Description>
                        <FieldError>Enter your API key.</FieldError>
                      </TextField>

                      <Select
                        fullWidth
                        value={isCustomModel ? CUSTOM_MODEL : settings.model}
                        onChange={(value) => {
                          if (typeof value === 'string') {
                            if (value === CUSTOM_MODEL) {
                              // Keep the current id when re-selecting Custom, so
                              // reopening the dropdown doesn't wipe what was typed.
                              setSettings((s) => (isCustomModel ? s : { ...s, model: '' }));
                            } else {
                              setSettings((s) => ({ ...s, model: value }));
                            }
                          }
                        }}
                      >
                        <Label>Model</Label>
                        <Select.Trigger>
                          <Select.Value>
                            {({ defaultChildren, isPlaceholder }) => {
                              if (isPlaceholder) return defaultChildren;
                              // Items render label + description; the closed
                              // trigger should only show the label.
                              if (isCustomModel) return 'Custom model';
                              return models.find((m) => m.value === settings.model)?.label ?? defaultChildren;
                            }}
                          </Select.Value>
                          <Select.Indicator />
                        </Select.Trigger>
                        <Select.Popover>
                          <ListBox>
                            {models.map((m) => (
                              <ListBox.Item key={m.value} id={m.value} textValue={m.label}>
                                {m.description ? (
                                  <div className="flex flex-col">
                                    <Label>{m.label}</Label>
                                    <Description>{m.description}</Description>
                                  </div>
                                ) : (
                                  m.label
                                )}
                                <ListBox.ItemIndicator />
                              </ListBox.Item>
                            ))}
                            <ListBox.Item id={CUSTOM_MODEL} textValue="Custom model">
                              <div className="flex flex-col">
                                <Label>Custom model</Label>
                                <Description>Type any model id of the selected provider</Description>
                              </div>
                              <ListBox.ItemIndicator />
                            </ListBox.Item>
                          </ListBox>
                        </Select.Popover>
                      </Select>

                      {isCustomModel && (
                        <TextField
                          className="w-full"
                          name="customModel"
                          isRequired
                          validate={(value) => (value.trim() ? true : 'Enter a model id.')}
                          value={settings.model}
                          onChange={(model) => setSettings((s) => ({ ...s, model }))}
                        >
                          <Label>Custom model id</Label>
                          <Input
                            className="w-full"
                            placeholder={API_KEY_MODEL_PLACEHOLDER[settings.provider]}
                          />
                          <Description>
                            The exact model id the {PROVIDER_LABEL[settings.provider]} API expects.
                          </Description>
                          <FieldError>Enter a model id.</FieldError>
                        </TextField>
                      )}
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
                            {isPending ? <Spinner color="current" size="sm" /> : <PlugConnection className="size-4" />}
                            {isPending ? 'Testing...' : 'Test connection'}
                          </>
                        )}
                      </Button>
                    </Fieldset.Actions>
                    {testResult && (
                      testResult.ok ? (
                        <Alert status="success" className="mt-2.5">
                          <Alert.Indicator />
                          <Alert.Content>
                            <Alert.Title>Connection successful</Alert.Title>
                          </Alert.Content>
                        </Alert>
                      ) : (
                        <Alert status="danger" className="mt-2.5">
                          <Alert.Indicator />
                          <Alert.Content>
                            <Alert.Title>Connection failed</Alert.Title>
                            <Alert.Description>
                              {testResult.msg}
                              <ul className="mt-2 list-inside list-disc space-y-1 text-sm">
                                <li>Check that the API key is correct</li>
                                <li>Verify the selected provider and model</li>
                                <li>Check your internet connection</li>
                              </ul>
                            </Alert.Description>
                          </Alert.Content>
                        </Alert>
                      )
                    )}
                  </Fieldset>

                  {/* Shortcut info */}
                  <Fieldset>
                    <Fieldset.Legend className="mb-4">Keyboard shortcuts</Fieldset.Legend>
                    <Fieldset.Group>
                      <div className="rounded-lg border border-edge bg-surface px-3.5 py-3">
                        <div className="mb-2 flex items-center justify-between">
                          <span className="text-xs text-muted">Improve selected text</span>
                          <Kbd>
                            <Kbd.Abbr keyValue={IS_MAC ? 'command' : 'ctrl'} />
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
                <Card.Footer className="mt-6 flex flex-row justify-end">
                  <Button variant="primary" type="submit">
                    {saved ? '✓ Saved' : 'Save changes'}
                  </Button>
                  {saveError && <span className="text-xs text-danger">⚠️ {saveError}</span>}
                </Card.Footer>
              </Form>
            </Card>
          </Tabs.Panel>

          <Tabs.Panel id="language">
            <Card className="w-full">
              <Card.Header>
                <Card.Description>
                  Choose your languages and customize the prompts for each action. Use{' '}
                  <code>{'{{text}}'}</code> to insert the selected text. Defaults are shown
                  below — edit a prompt to customize it; clearing a field restores the default.
                </Card.Description>
              </Card.Header>
              <Form aria-label="Language settings" onSubmit={handleSave}>
                <Card.Content className="flex flex-col gap-8">
                  {/* Language pair */}
                  <Fieldset>
                    <Fieldset.Legend className="mb-4">Language</Fieldset.Legend>
                    <Fieldset.Group>
                      <Select
                        fullWidth
                        value={settings.mainLanguage}
                        onChange={(value) => {
                          if (typeof value === 'string') {
                            const main = value as LanguageId;
                            setSettings((s) => ({
                              ...s,
                              mainLanguage: main,
                              // Native language must differ from the assistance
                              // language; swap them if they collide.
                              ...(s.nativeLanguage === main && { nativeLanguage: s.mainLanguage }),
                              customPrompts: pruneDefaultPrompts(
                                s.customPrompts,
                                getDefaultPrompts(s.mainLanguage, s.nativeLanguage)
                              ),
                            }));
                          }
                        }}
                      >
                        <Label>Assistance language</Label>
                        <Select.Trigger>
                          <Select.Value />
                          <Select.Indicator />
                        </Select.Trigger>
                        <Select.Popover>
                          <ListBox>
                            {LANGUAGES.map((l) => (
                              <ListBox.Item key={l.id} id={l.id} textValue={l.label}>
                                {l.label}
                                <ListBox.ItemIndicator />
                              </ListBox.Item>
                            ))}
                          </ListBox>
                        </Select.Popover>
                        <Description>The language you want writing help in.</Description>
                      </Select>

                      <Select
                        fullWidth
                        value={settings.nativeLanguage}
                        onChange={(value) => {
                          if (typeof value === 'string') {
                            setSettings((s) => ({
                              ...s,
                              nativeLanguage: value as LanguageId,
                              customPrompts: pruneDefaultPrompts(
                                s.customPrompts,
                                getDefaultPrompts(s.mainLanguage, s.nativeLanguage)
                              ),
                            }));
                          }
                        }}
                      >
                        <Label>Native language</Label>
                        <Select.Trigger>
                          <Select.Value />
                          <Select.Indicator />
                        </Select.Trigger>
                        <Select.Popover>
                          <ListBox>
                            {/* The native language can't be the assistance language */}
                            {LANGUAGES.filter((l) => l.id !== settings.mainLanguage).map((l) => (
                              <ListBox.Item key={l.id} id={l.id} textValue={l.label}>
                                {l.label}
                                <ListBox.ItemIndicator />
                              </ListBox.Item>
                            ))}
                          </ListBox>
                        </Select.Popover>
                        <Description>Your native language, used for the second translate action.</Description>
                      </Select>
                    </Fieldset.Group>
                  </Fieldset>

                  <Fieldset>
                    <Fieldset.Legend className="mb-4">Custom prompts</Fieldset.Legend>
                    <Fieldset.Group>
                      {actions.map((action) => (
                        <TextField
                          key={action.id}
                          fullWidth
                          value={settings.customPrompts[action.id] ?? defaultPrompts[action.id]}
                          onChange={(prompt) => setSettings((s) => ({
                            ...s,
                            customPrompts: { ...s.customPrompts, [action.id]: prompt },
                          }))}
                        >
                          <Label className="flex items-center gap-1.5">
                            <action.Icon className="size-3.5 text-muted" />
                            {action.label}
                          </Label>
                          <TextArea
                            rows={10}
                            placeholder="Add custom prompt"
                            className="resize-none leading-normal"
                            variant="secondary"
                          />
                          <Description>
                            Characters: {(settings.customPrompts[action.id] ?? defaultPrompts[action.id]).length}
                          </Description>
                        </TextField>
                      ))}
                    </Fieldset.Group>
                  </Fieldset>
                </Card.Content>
                <Card.Footer className="mt-4 flex flex-row justify-end">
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

