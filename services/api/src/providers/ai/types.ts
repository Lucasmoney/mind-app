import type { AiProviderId } from '@mind/core';

/** Provider-agnostic contract. The app never talks to a provider directly. */

export interface AiCompletionRequest {
  system: string;
  prompt: string;
  /** Ask the model for a JSON object when the provider supports it. */
  json?: boolean;
  maxOutputTokens?: number;
  temperature?: number;
}

export interface AiCompletion {
  text: string;
  inputTokens: number;
  outputTokens: number;
  provider: AiProviderId;
  model: string;
}

export interface AiProvider {
  readonly id: AiProviderId;
  readonly model: string;
  complete(request: AiCompletionRequest): Promise<AiCompletion>;
}

export class AiProviderError extends Error {
  readonly statusCode: number;
  readonly retryable: boolean;

  constructor(message: string, statusCode = 502, retryable = false) {
    super(message);
    this.name = 'AiProviderError';
    this.statusCode = statusCode;
    this.retryable = retryable;
  }
}

export async function postJson(
  fetchImpl: typeof fetch,
  url: string,
  init: RequestInit,
  timeoutMs = 60_000,
): Promise<unknown> {
  let response: Response;
  try {
    response = await fetchImpl(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
  } catch {
    throw new AiProviderError('Não foi possível contatar o provedor de IA.', 502, true);
  }
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    if (response.status === 429) {
      throw new AiProviderError('O provedor de IA limitou a taxa de requisições.', 429, true);
    }
    throw new AiProviderError(
      `Provedor de IA respondeu ${response.status}: ${detail.slice(0, 300)}`,
      502,
      response.status >= 500,
    );
  }
  return response.json();
}
