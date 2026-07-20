import type { AICompletionCommand } from './types';

/**
 * Shared HTTP execution logic for provider completion commands: performs the
 * fetch, guards against non-JSON error bodies, and normalizes failures into
 * a single Error type. Subclasses only describe *what* request to send and
 * *how* to read the reply.
 */
export abstract class BaseCompletionCommand implements AICompletionCommand {
  /**
   * @param apiKey - Secret key for the target provider.
   * @param model - Model id to invoke.
   * @param prompt - Fully-rendered prompt text.
   */
  constructor(
    protected readonly apiKey: string,
    protected readonly model: string,
    protected readonly prompt: string,
  ) {}

  /** Human-readable provider name, used to label thrown errors. */
  protected abstract readonly providerLabel: string;

  /**
   * Builds the fetch URL and init options for this provider's request.
   *
   * @returns The endpoint URL and fetch `RequestInit`.
   */
  protected abstract buildRequest(): { url: string; init: RequestInit };

  /**
   * Extracts the reply text from a successful response body.
   *
   * @param data - Parsed JSON response body.
   * @returns The model's text reply, or an empty string if absent.
   */
  protected abstract extractText(data: any): string;

  /**
   * Sends the request built by {@link buildRequest} and returns the text
   * extracted by {@link extractText}.
   *
   * @returns The raw text response from the model.
   * @throws {Error} If the HTTP response is not ok, or the provider returns an API-level error.
   */
  async execute(): Promise<string> {
    const { url, init } = this.buildRequest();
    const res = await fetch(url, init);
    // Gateways can answer 5xx with HTML — don't let res.json() mask the status.
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(data?.error?.message || `${this.providerLabel} API error (${res.status})`);
    }
    return this.extractText(data) || '';
  }
}
