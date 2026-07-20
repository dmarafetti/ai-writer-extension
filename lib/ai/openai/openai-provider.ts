import type { AICompletionCommand, AIProvider, AIProviderId } from '../types';
import { OpenAICompletionCommand } from './openai-completion-command';

/** Produces {@link OpenAICompletionCommand} instances for the OpenAI provider. */
export class OpenAIProvider implements AIProvider {
  /** @inheritdoc */
  readonly id: AIProviderId = 'openai';

  /** @inheritdoc */
  readonly defaultModel = 'gpt-5.6-sol';

  /** @inheritdoc */
  createCommand(apiKey: string, model: string, prompt: string): AICompletionCommand {
    return new OpenAICompletionCommand(apiKey, model, prompt);
  }
}
