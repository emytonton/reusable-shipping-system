import { CarrierHttpError, CarrierTimeoutError } from '../carriers/carrier-errors';

/**
 * Regras que dizem como cada erro de uma transportadora é tratado pela resiliência.
 *
 * Os erros que vêm direto do `fetch` são identificados pelo nome, porque `instanceof`
 * falha quando o erro foi criado em outro contexto (como acontece no Jest).
 */
function errorName(error: unknown): string | undefined {
  return (error as { name?: string } | null)?.name;
}

/** Falhas passageiras valem uma nova tentativa: timeout, erro de rede e respostas 5xx. */
export function isRetryable(error: unknown): boolean {
  if (error instanceof CarrierTimeoutError) return true;
  if (error instanceof CarrierHttpError) return error.isServerError;

  const name = errorName(error);
  // TimeoutError: o tempo acabou durante a leitura do corpo da resposta.
  // TypeError: é assim que o fetch informa falhas de rede, como ECONNREFUSED.
  return name === 'TimeoutError' || name === 'TypeError';
}

/**
 * Um erro 4xx indica um problema na requisição, e não uma queda da transportadora.
 * Por isso, ele não conta como falha do circuito.
 */
export function isClientError(error: unknown): boolean {
  return error instanceof CarrierHttpError && !error.isServerError;
}
