/**
 * Identifiers for the AI providers supported by the extension, matching the
 * `provider` value persisted in `chrome.storage.sync` by the options page.
 */
export type AIProviderId = 'anthropic' | 'openai' | 'google' | 'nearai';

/**
 * A model offered in the options page's model selector. Items without a
 * description render as a plain label.
 */
export interface ModelOption {
  /** Model id sent to the provider's API. */
  value: string;
  /** Display name shown in the selector. */
  label: string;
  /** Optional one-line description shown under the label. */
  description?: string;
}

/**
 * A single, self-contained request to an AI provider's completion endpoint.
 * Encapsulates the request payload so it can be constructed, queued, retried,
 * or logged independently of the provider that created it.
 */
export interface AICompletionCommand {
  /**
   * Sends the encapsulated request to the provider's API and returns the
   * raw text reply (before suggestion parsing).
   *
   * @returns The raw text response from the model.
   * @throws {Error} If the HTTP response is not ok, or the provider returns an API-level error.
   */
  execute(): Promise<string>;
}

/**
 * Builds {@link AICompletionCommand} instances for a specific AI provider.
 * Concrete providers know their endpoint, auth scheme, and response shape;
 * they do not perform requests themselves — that responsibility belongs to
 * the command they produce.
 */
export interface AIProvider {
  /** Unique identifier matching the `provider` value stored in extension settings. */
  readonly id: AIProviderId;

  /** Model id used when the user hasn't configured one explicitly. */
  readonly defaultModel: string;

  /** Display name shown in the options page (e.g. "Anthropic"). */
  readonly label: string;

  /** Models offered in the options page's model selector for this provider. */
  readonly models: ModelOption[];

  /** Placeholder shown in the API key input (e.g. "sk-ant-..."). */
  readonly apiKeyPlaceholder: string;

  /** Placeholder shown in the custom model id input (e.g. "claude-..."). */
  readonly customModelPlaceholder: string;

  /** Label linking to where the user can obtain an API key (e.g. "→ console.anthropic.com"). */
  readonly apiKeyDocsLabel: string;

  /**
   * Creates the command that will perform a single completion request.
   *
   * @param apiKey - Secret key for this provider, read from extension storage.
   * @param model - Model id to invoke (falls back to {@link defaultModel} by the caller).
   * @param prompt - Fully-rendered prompt text (template already substituted).
   * @returns A command ready to be executed.
   */
  createCommand(apiKey: string, model: string, prompt: string): AICompletionCommand;
}
