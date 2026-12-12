import { BaseCompletionCommand } from '../base-completion-command';

/**
 * Options that differentiate one OpenAI-compatible gateway from another.
 */
export interface OpenAICompatibleOptions {
  /**
   * API root including the version segment (e.g. `https://api.openai.com/v1`).
   * Trailing slashes are ignored.
   */
  baseUrl: string;
  /** Human-readable name used in error messages. */
  providerLabel: string;
  /**
   * When true, attach `reasoning_effort` for OpenAI reasoning model ids
   * (`gpt-5*`, `o1`, `o3`, …). Other gateways reject that parameter.
   */
  includeReasoningEffort?: boolean;
}

/**
 * Shared Chat Completions client for any OpenAI-compatible HTTP API
 * (OpenAI, NEAR AI Cloud, and similar gateways).
 */
export class OpenAICompatibleCompletionCommand extends BaseCompletionCommand {
  /**
   * @param apiKey - Bearer token for the gateway.
   * @param model - Model id as accepted by that gateway.
   * @param prompt - Fully-rendered user prompt.
   * @param compatible - Gateway URL and provider-specific quirks.
   */
  constructor(
    apiKey: string,
    model: string,
    prompt: string,
    private readonly compatible: OpenAICompatibleOptions,
  ) {
    super(apiKey, model, prompt);
  }

  /** @inheritdoc */
  protected get providerLabel(): string {
    return this.compatible.providerLabel;
  }

  /** @inheritdoc */
  protected buildRequest(): { url: string; init: RequestInit } {
    const base = this.compatible.baseUrl.replace(/\/+$/, '');
    const body: Record<string, unknown> = {
      model: this.model,
      messages: [{ role: 'user', content: this.prompt }],
    };
    // OpenAI reasoning models only — gpt-4* and most other gateways reject this.
    if (this.compatible.includeReasoningEffort && /^(gpt-5|o\d)/.test(this.model)) {
      body.reasoning_effort = 'medium';
    }
    return {
      url: `${base}/chat/completions`,
      init: {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify(body),
      },
    };
  }

  /** @inheritdoc */
  protected extractText(data: any): string {
    return data?.choices?.[0]?.message?.content || '';
  }
}
