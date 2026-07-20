import { BaseCompletionCommand } from '../base-completion-command';

/** Executes a single completion request against the Anthropic Messages API. */
export class AnthropicCompletionCommand extends BaseCompletionCommand {
  /** @inheritdoc */
  protected readonly providerLabel = 'Anthropic';

  /** @inheritdoc */
  protected buildRequest(): { url: string; init: RequestInit } {
    return {
      url: 'https://api.anthropic.com/v1/messages',
      init: {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-api-key': this.apiKey,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
        },
        body: JSON.stringify({
          model: this.model,
          max_tokens: 2048,
          messages: [{ role: 'user', content: this.prompt }],
        }),
      },
    };
  }

  /** @inheritdoc */
  protected extractText(data: any): string {
    return data?.content?.[0]?.text || '';
  }
}
