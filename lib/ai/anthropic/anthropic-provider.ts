import type { AICompletionCommand, AIProvider, AIProviderId, ModelOption } from '../types';
import { AnthropicCompletionCommand } from './anthropic-completion-command';

/** Produces {@link AnthropicCompletionCommand} instances for the Anthropic provider. */
export class AnthropicProvider implements AIProvider {
  /** @inheritdoc */
  readonly id: AIProviderId = 'anthropic';

  /** @inheritdoc */
  readonly defaultModel = 'claude-sonnet-4-20250514';

  /** @inheritdoc */
  readonly label = 'Anthropic';

  /** @inheritdoc */
  readonly apiKeyPlaceholder = 'sk-ant-...';

  /** @inheritdoc */
  readonly customModelPlaceholder = 'claude-...';

  /** @inheritdoc */
  readonly apiKeyDocsLabel = '→ console.anthropic.com';

  /** @inheritdoc */
  readonly models: ModelOption[] = [
    { value: 'claude-sonnet-4-20250514', label: 'Claude Sonnet 4 (recommended)' },
    { value: 'claude-opus-4-5', label: 'Claude Opus 4.5 (most capable)' },
    { value: 'claude-haiku-4-5-20251001', label: 'Claude Haiku 4.5 (fastest)' },
  ];

  /** @inheritdoc */
  createCommand(apiKey: string, model: string, prompt: string): AICompletionCommand {
    return new AnthropicCompletionCommand(apiKey, model, prompt);
  }
}
