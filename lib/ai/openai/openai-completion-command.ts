import { BaseCompletionCommand } from '../base-completion-command';

/** Executes a single completion request against the OpenAI Chat Completions API. */
export class OpenAICompletionCommand extends BaseCompletionCommand {
  /** @inheritdoc */
  protected readonly providerLabel = 'OpenAI';

  /** @inheritdoc */
  protected buildRequest(): { url: string; init: RequestInit } {
    return {
      url: 'https://api.openai.com/v1/chat/completions',
      init: {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          messages: [{ role: 'user', content: this.prompt }],
          // Reasoning models only — gpt-4* rejects this parameter.
          ...(/^(gpt-5|o\d)/.test(this.model) ? { reasoning_effort: 'medium' } : {}),
        }),
      },
    };
  }

  /** @inheritdoc */
  protected extractText(data: any): string {
    return data?.choices?.[0]?.message?.content || '';
  }
}
