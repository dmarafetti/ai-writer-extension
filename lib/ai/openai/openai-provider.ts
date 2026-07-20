import type { AICompletionCommand, AIProvider, AIProviderId, ModelOption } from '../types';
import { OpenAICompletionCommand } from './openai-completion-command';

/** Produces {@link OpenAICompletionCommand} instances for the OpenAI provider. */
export class OpenAIProvider implements AIProvider {
  /** @inheritdoc */
  readonly id: AIProviderId = 'openai';

  /** @inheritdoc */
  readonly defaultModel = 'gpt-5.6-sol';

  /** @inheritdoc */
  readonly label = 'OpenAI';

  /** @inheritdoc */
  readonly apiKeyPlaceholder = 'sk-...';

  /** @inheritdoc */
  readonly customModelPlaceholder = 'gpt-...';

  /** @inheritdoc */
  readonly apiKeyDocsLabel = '→ platform.openai.com/api-keys';

  /** @inheritdoc */
  readonly models: ModelOption[] = [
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

  /** @inheritdoc */
  createCommand(apiKey: string, model: string, prompt: string): AICompletionCommand {
    return new OpenAICompletionCommand(apiKey, model, prompt);
  }
}
