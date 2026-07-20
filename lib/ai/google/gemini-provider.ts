import type { AICompletionCommand, AIProvider, AIProviderId, ModelOption } from '../types';
import { GeminiCompletionCommand } from './gemini-completion-command';

/** Produces {@link GeminiCompletionCommand} instances for the Google Gemini provider. */
export class GeminiProvider implements AIProvider {
  /** @inheritdoc */
  readonly id: AIProviderId = 'google';

  /** @inheritdoc */
  readonly defaultModel = 'gemini-3.5-flash';

  /** @inheritdoc */
  readonly label = 'Google';

  /** @inheritdoc */
  readonly apiKeyPlaceholder = 'AIza...';

  /** @inheritdoc */
  readonly customModelPlaceholder = 'gemini-...';

  /** @inheritdoc */
  readonly apiKeyDocsLabel = '→ aistudio.google.com/apikey';

  /** @inheritdoc */
  readonly models: ModelOption[] = [
    { value: 'gemini-3.5-flash', label: 'Gemini 3.5 Flash (recommended)', description: 'Best price-performance for fast, high-volume tasks' },
    { value: 'gemini-3.1-pro-preview', label: 'Gemini 3.1 Pro', description: 'Most capable model for complex tasks' },
    { value: 'gemini-3.1-flash-lite', label: 'Gemini 3.1 Flash-Lite', description: 'Fastest and most cost-efficient' },
  ];

  /** @inheritdoc */
  createCommand(apiKey: string, model: string, prompt: string): AICompletionCommand {
    return new GeminiCompletionCommand(apiKey, model, prompt);
  }
}
