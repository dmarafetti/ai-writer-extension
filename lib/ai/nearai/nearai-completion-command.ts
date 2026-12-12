import { OpenAICompatibleCompletionCommand } from '../openai-compatible/openai-compatible-completion-command';

/** Executes a single completion request against the NEAR AI Cloud gateway. */
export class NearAICompletionCommand extends OpenAICompatibleCompletionCommand {
  /**
   * @param apiKey - NEAR AI Cloud API key.
   * @param model - Gateway model id (e.g. `Qwen/Qwen3-VL-30B-A3B-Instruct`).
   * @param prompt - Fully-rendered user prompt.
   */
  constructor(apiKey: string, model: string, prompt: string) {
    super(apiKey, model, prompt, {
      baseUrl: 'https://cloud-api.near.ai/v1',
      providerLabel: 'NEAR AI',
    });
  }
}
