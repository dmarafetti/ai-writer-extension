import type { AIProvider, AIProviderId } from './types';
import { AnthropicProvider } from './anthropic/anthropic-provider';
import { OpenAIProvider } from './openai/openai-provider';
import { GeminiProvider } from './google/gemini-provider';

/**
 * Resolves the {@link AIProvider} for a given id, defaulting to Anthropic
 * when unset or unrecognized. Only the requested provider is instantiated.
 *
 * @param id - Provider id as stored in extension settings.
 * @returns The matching provider instance.
 */
export function getProvider(id?: string): AIProvider {
  switch (id as AIProviderId) {
    case 'openai':
      return new OpenAIProvider();
    case 'google':
      return new GeminiProvider();
    case 'anthropic':
    default:
      return new AnthropicProvider();
  }
}
