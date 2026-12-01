import { CarrierHttpError, CarrierTimeoutError } from './carrier-errors';

/**
 * Cliente HTTP reutilizado por todos os adapters.
 * Faz uma única tentativa com tempo limite (`AbortSignal.timeout`) e transforma
 * as falhas em erros tipados. A camada de resiliência usa esses erros para decidir
 * se repete (timeout, erro de rede, 5xx) ou não (4xx).
 */
export async function postJson<T>(url: string, body: unknown, timeoutMs: number): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    if (error instanceof DOMException && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
      throw new CarrierTimeoutError(timeoutMs, { cause: error });
    }
    throw error; // erro de rede, por exemplo ECONNREFUSED
  }

  if (!response.ok) {
    throw new CarrierHttpError(response.status);
  }
  return (await response.json()) as T;
}
