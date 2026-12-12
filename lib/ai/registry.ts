import type { AIProvider, AIProviderId } from './types';
import { AnthropicProvider } from './anthropic/anthropic-provider';
import { OpenAIProvider } from './openai/openai-provider';
import { GeminiProvider } from './google/gemini-provider';
import { NearAIProvider } from './nearai/nearai-provider';

/** All provider ids the extension supports, in the order they're offered to the user. */
const ALL_PROVIDER_IDS: AIProviderId[] = ['anthropic', 'openai', 'google', 'nearai'];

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
    case 'nearai':
      return new NearAIProvider();
    case 'anthropic':
    default:
      return new AnthropicProvider();
  }
}

/**
 * Instantiates every supported provider, in display order. Used by the
 * options page to render the provider picker without hardcoding the list.
 *
 * @returns One instance per supported provider.
 */
export function listProviders(): AIProvider[] {
  return ALL_PROVIDER_IDS.map((id) => getProvider(id));
}
