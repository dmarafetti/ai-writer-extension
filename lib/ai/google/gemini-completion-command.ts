import { BaseCompletionCommand } from '../base-completion-command';

/** Executes a single completion request against the Gemini Interactions API (Google AI Studio). */
export class GeminiCompletionCommand extends BaseCompletionCommand {
  /** @inheritdoc */
  protected readonly providerLabel = 'Gemini';

  /** @inheritdoc */
  protected buildRequest(): { url: string; init: RequestInit } {
    return {
      url: 'https://generativelanguage.googleapis.com/v1beta/interactions',
      init: {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-goog-api-key': this.apiKey,
        },
        body: JSON.stringify({ model: this.model, input: this.prompt }),
      },
    };
  }

  /** @inheritdoc */
  protected extractText(data: any): string {
    // The REST API returns a `steps` array (no top-level `output_text` — that's
    // an SDK-only convenience getter). Pull the text from the final model_output step.
    const steps = (data?.steps as Array<{ type: string; content?: Array<{ type: string; text?: string }> }>) || [];
    const lastOutput = [...steps].reverse().find((step) => step.type === 'model_output');
    return lastOutput?.content?.find((part) => part.type === 'text')?.text || '';
  }
}
