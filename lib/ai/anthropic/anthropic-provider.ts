import type { AICompletionCommand, AIProvider, AIProviderId } from '../types';
import { AnthropicCompletionCommand } from './anthropic-completion-command';

/** Produces {@link AnthropicCompletionCommand} instances for the Anthropic provider. */
export class AnthropicProvider implements AIProvider {
  /** @inheritdoc */
  readonly id: AIProviderId = 'anthropic';

  /** @inheritdoc */
  readonly defaultModel = 'claude-sonnet-4-20250514';

  /** @inheritdoc */
  createCommand(apiKey: string, model: string, prompt: string): AICompletionCommand {
    return new AnthropicCompletionCommand(apiKey, model, prompt);
  }
}
