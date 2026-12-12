import type { AIProvider } from './types';

/**
 * Picks the model id to actually use for a provider, given what the user saved.
 *
 * - A model that is in the provider's curated list is used as-is.
 * - A model the user explicitly entered via "Custom model" (`customModel` true)
 *   is used as-is, even though it isn't in the list.
 * - Anything else (nothing saved, or a model that was removed from the list in
 *   an update) falls back to the provider's recommended default, so users don't
 *   stay pinned to a model that was dropped for being slow or broken.
 *
 * @param provider - The configured provider.
 * @param model - The saved model id, if any.
 * @param customModel - Whether the user explicitly chose "Custom model".
 * @returns The model id to send to the provider.
 */
export function resolveModel(provider: AIProvider, model?: string, customModel?: boolean): string {
  const id = model?.trim();
  if (!id) return provider.defaultModel;
  if (customModel || provider.models.some((m) => m.value === id)) return id;
  return provider.defaultModel;
}
