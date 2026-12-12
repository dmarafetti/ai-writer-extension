import React, { useEffect, useState } from 'react';
import { Button, Card, Description, Kbd, Spinner } from '@heroui/react';
import { Gear } from '@gravity-ui/icons';
import { getProvider } from '../../lib/ai/registry';
import { resolveModel } from '../../lib/ai/resolve-model';

/**
 * The extension shortcut defaults to Command+Shift+U on Mac and Ctrl+Shift+U
 * elsewhere (see wxt.config.ts) — show the right modifier for this platform.
 */
const IS_MAC = /Mac/i.test(navigator.platform);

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
    chrome.storage.sync.get(['apiKey', 'provider', 'model', 'customModel'], (data: { apiKey?: string; provider?: string; model?: string; customModel?: boolean }) => {
      setProvider(data.provider || 'anthropic');
      // Show the model requests will actually use (a model removed from the
      // list falls back to the provider's recommended one).
      setModel(resolveModel(getProvider(data.provider), data.model, data.customModel));
      // The API key lives in storage.local; fall back to sync for older versions.
      chrome.storage.local.get('apiKey', (local: { apiKey?: string }) => {
        setHasKey(!!(local.apiKey || data.apiKey));
      });
    });
  }, []);

  return (
    <div className="w-70 bg-canvas p-3 font-sans text-fg">
      <Card className="w-full">
        <Card.Header className="flex-row items-center gap-2.5">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-linear-to-br from-accent to-accent-soft text-sm text-white">
            ✦
          </div>
          <div>
            <Card.Title className="text-sm">AI Writing Assistant</Card.Title>
            <Card.Description className="text-[11px]">Powered by Claude, GPT & Gemini</Card.Description>
          </div>
        </Card.Header>

        <Card.Content className="flex flex-col gap-4">
          {/* Status */}
          <div>
            <div className="flex items-center gap-2">
              {hasKey === null ? (
                <Spinner size="sm" className="size-3" />
              ) : (
                <div
                  className={`h-1.75 w-1.75 rounded-full ${hasKey ? 'bg-success' : 'bg-danger'}`}
                />
              )}
              <span className="text-xs text-muted">
                {hasKey === null
                  ? 'Loading...'
                  : hasKey
                    ? `${getProvider(provider).label} connected`
                    : 'No API key'}
              </span>
            </div>
            {hasKey && model && (
              <Description className="mt-1 pl-3.75 text-[11px]">{model}</Description>
            )}
          </div>

          {/* Quick actions */}
          <div>
            <div className="mb-2 text-[10px] uppercase tracking-wide text-faint">How to use</div>
            <div className="flex flex-col gap-1.5">
              <Tip text="Select text in any field" />
              <Tip text="Right click → AI Writing Assistant" />
              <Tip
                text={
                  <>
                    Or{' '}
                    <Kbd className="h-4 rounded-sm px-1">
                      <Kbd.Abbr keyValue={IS_MAC ? 'command' : 'ctrl'} />
                      <Kbd.Abbr keyValue="shift" />
                      <Kbd.Content>H</Kbd.Content>
                    </Kbd>{' '}
                    fix /{' '}
                    <Kbd className="h-4 rounded-sm px-1">
                      <Kbd.Abbr keyValue={IS_MAC ? 'command' : 'ctrl'} />
                      <Kbd.Abbr keyValue="shift" />
                      <Kbd.Content>U</Kbd.Content>
                    </Kbd>{' '}
                    improve
                  </>
                }
              />
            </div>
          </div>
        </Card.Content>

        <Card.Footer>
          <Button
            fullWidth
            size="sm"
            variant={hasKey ? 'secondary' : 'primary'}
            onPress={() => chrome.runtime.openOptionsPage()}
          >
            <Gear className="size-4" />
            {hasKey ? 'Settings' : 'Set up API key'}
          </Button>
        </Card.Footer>
      </Card>
    </div>
  );
}

/**
 * Single row of the "how to use" list: a small accent arrow followed by the tip text.
 *
 * @param text Tip content.
 */
function Tip({ text }: { text: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2">
      <span className="shrink-0 text-[11px] text-accent">→</span>
      <span className="text-[11px] leading-snug text-muted">{text}</span>
    </div>
  );
}

