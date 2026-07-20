import type { AICompletionCommand, AIProvider, AIProviderId } from '../types';
import { GeminiCompletionCommand } from './gemini-completion-command';

/** Produces {@link GeminiCompletionCommand} instances for the Google Gemini provider. */
export class GeminiProvider implements AIProvider {
  /** @inheritdoc */
  readonly id: AIProviderId = 'google';

  /** @inheritdoc */
  readonly defaultModel = 'gemini-3.5-flash';

  /** @inheritdoc */
  createCommand(apiKey: string, model: string, prompt: string): AICompletionCommand {
    return new GeminiCompletionCommand(apiKey, model, prompt);
  }
}
