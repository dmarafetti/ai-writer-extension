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
import { getProvider, listProviders } from '../../lib/ai/registry';
import { resolveModel } from '../../lib/ai/resolve-model';
import type { AIProviderId } from '../../lib/ai/types';

// ── Types ──────────────────────────────────────────────────────────────────────
/**
 * Supported AI providers.
 */
type Provider = AIProviderId;

/**
 * User settings persisted in chrome.storage.sync.
 */
interface Settings {
  provider: Provider;
  apiKey: string;
  model: string;
  /**
   * True when the user picked "Custom model" and typed the id. Without it, a
   * model that isn't in the provider's list (removed in an update) falls back
   * to the provider's recommended one; see resolveModel.
   */
  customModel: boolean;
  customPrompts: Record<string, string>;
  /** Language the user wants writing assistance in (e.g. "Improve English"). */
  mainLanguage: LanguageId;
  /** The user's native language, target of the second translate action. */
  nativeLanguage: LanguageId;
}

/**
 * Sentinel id for the "Custom model" dropdown item. It is never persisted:
 * settings.model always holds the actual model id, and settings.customModel
 * marks the selection as custom.
 */
const CUSTOM_MODEL = 'custom';

/**
 * One-line marketing blurb shown under each provider's radio option. Purely
 * cosmetic — unlike the other per-provider fields, it isn't part of the
 * {@link AIProvider} domain metadata.
 */
const PROVIDER_MODELS_DESCRIPTION: Record<Provider, string> = {
  anthropic: 'Claude models',
  openai: 'GPT models',
  google: 'Gemini models',
  nearai: 'NEAR AI Cloud models',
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
 * Shortcut defaults use Command on Mac and Ctrl elsewhere (see wxt.config.ts) —
 * show the right modifier for this platform.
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
    model: getProvider('anthropic').defaultModel,
    customModel: false,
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
    chrome.storage.sync.get(['provider', 'apiKey', 'model', 'customModel', 'customPrompts', 'mainLanguage', 'nativeLanguage'], (data: Partial<Settings>) => {
      // The API key lives in storage.local (not synced to the Google account);
      // fall back to the sync copy for keys saved by older versions.
      chrome.storage.local.get('apiKey', (local: { apiKey?: string }) => {
        setSettings((prev) => ({
          ...prev,
          ...(data.provider && { provider: data.provider }),
          // A saved model that was removed from the list shows the recommended
          // one instead (requests already use it; Save persists it).
          model: resolveModel(getProvider(data.provider ?? prev.provider), data.model, data.customModel),
          customModel: !!data.customModel,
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
          customModel: settings.customModel,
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
   * Provider metadata (models, labels, placeholders) for the currently
   * selected provider. "Custom model" is shown when the user picked it
   * explicitly, with the typed id in the text box.
   */
  const provider = getProvider(settings.provider);
  const models = provider.models;
  const isCustomModel = settings.customModel;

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
                            model: getProvider(p).defaultModel,
                            customModel: false,
                            apiKey: '',
                          }));
                        }}
                        className="w-full"
                      >
                        {listProviders().map((p) => (
                          <Radio key={p.id} value={p.id}>
                            <Radio.Content>
                              <Radio.Control>
                                <Radio.Indicator />
                              </Radio.Control>
                              {p.label}
                            </Radio.Content>
                            <Description>{PROVIDER_MODELS_DESCRIPTION[p.id]}</Description>
                          </Radio>
                        ))}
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
                            placeholder={provider.apiKeyPlaceholder}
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
                          {provider.apiKeyDocsLabel}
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
                              setSettings((s) => (isCustomModel ? s : { ...s, model: '', customModel: true }));
                            } else {
                              setSettings((s) => ({ ...s, model: value, customModel: false }));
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
                            placeholder={provider.customModelPlaceholder}
                          />
                          <Description>
                            The exact model id the {provider.label} API expects.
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
                          <span className="text-xs text-muted">Fix grammar</span>
                          <Kbd>
                            <Kbd.Abbr keyValue={IS_MAC ? 'command' : 'ctrl'} />
                            <Kbd.Abbr keyValue="shift" />
                            <Kbd.Content>H</Kbd.Content>
                          </Kbd>
                        </div>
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

