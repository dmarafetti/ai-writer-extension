import { OpenAICompatibleCompletionCommand } from '../openai-compatible/openai-compatible-completion-command';

/** Executes a single completion request against the OpenAI Chat Completions API. */
export class OpenAICompletionCommand extends OpenAICompatibleCompletionCommand {
  /**
   * @param apiKey - OpenAI API key.
   * @param model - OpenAI model id.
   * @param prompt - Fully-rendered user prompt.
   */
  constructor(apiKey: string, model: string, prompt: string) {
    super(apiKey, model, prompt, {
      baseUrl: 'https://api.openai.com/v1',
      providerLabel: 'OpenAI',
      includeReasoningEffort: true,
    });
  }
}
