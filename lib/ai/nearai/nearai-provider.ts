import type { AICompletionCommand, AIProvider, AIProviderId, ModelOption } from '../types';
import { NearAICompletionCommand } from './nearai-completion-command';

/** Produces {@link NearAICompletionCommand} instances for the NEAR AI Cloud provider. */
export class NearAIProvider implements AIProvider {
  /** @inheritdoc */
  readonly id: AIProviderId = 'nearai';

  /** @inheritdoc */
  readonly defaultModel = 'Qwen/Qwen3-VL-30B-A3B-Instruct';

  /** @inheritdoc */
  readonly label = 'NEAR AI';

  /** @inheritdoc */
  readonly apiKeyPlaceholder = 'sk-...';

  /** @inheritdoc */
  readonly customModelPlaceholder = 'org/model-...';

  /** @inheritdoc */
  readonly apiKeyDocsLabel = '→ cloud.near.ai';

  /**
   * A short curated list; the gateway catalog changes often — use Custom model
   * for any id from `GET https://cloud-api.near.ai/v1/models`.
   */
  readonly models: ModelOption[] = [
    {
      value: 'Qwen/Qwen3-VL-30B-A3B-Instruct',
      label: 'Qwen3 30B A3B Instruct (recommended)',
      description: 'Lowest latency (under 1s), no thinking step, good grammar fixes',
    },
    {
      value: 'anthropic/claude-haiku-5-5',
      label: 'Claude Haiku 5.5',
      description: 'Accurate grammar fixes, a bit slower (~2-3s)',
    },
    {
      value: 'openai/gpt-6-luna',
      label: 'GPT-6 Luna',
      description: 'Very accurate grammar fixes, light thinking step (~2-3s)',
    },
  ];

  /** @inheritdoc */
  createCommand(apiKey: string, model: string, prompt: string): AICompletionCommand {
    return new NearAICompletionCommand(apiKey, model, prompt);
  }
}
