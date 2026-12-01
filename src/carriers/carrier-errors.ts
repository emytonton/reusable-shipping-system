import type { UnavailableReason } from '../quotes/quote.types';

/**
 * Erro padronizado de indisponibilidade de uma transportadora.
 * A camada de resiliência deve rejeitar com este erro para que a cotação
 * saiba qual motivo devolver em `unavailableCarriers`.
 */
export class CarrierUnavailableError extends Error {
  constructor(
    readonly carrierId: string,
    readonly reason: UnavailableReason,
    options?: { cause?: unknown },
  ) {
    super(`Transportadora ${carrierId} indisponível: ${reason}`, options);
    this.name = 'CarrierUnavailableError';
  }
}

/** A transportadora respondeu com um status de erro (4xx ou 5xx). */
export class CarrierHttpError extends Error {
  constructor(readonly status: number) {
    super(`Transportadora respondeu com status ${status}`);
    this.name = 'CarrierHttpError';
  }

  get isServerError(): boolean {
    return this.status >= 500;
  }
}

/** Uma tentativa passou do tempo limite. */
export class CarrierTimeoutError extends Error {
  constructor(
    readonly timeoutMs: number,
    options?: { cause?: unknown },
  ) {
    super(`Transportadora não respondeu em ${timeoutMs} ms`, options);
    this.name = 'CarrierTimeoutError';
  }
}

/** Converte qualquer erro no motivo que vai para `unavailableCarriers`. */
export function toUnavailableReason(error: unknown): UnavailableReason {
  if (error instanceof CarrierUnavailableError) return error.reason;
  if (error instanceof CarrierTimeoutError) return 'TIMEOUT';
  return 'CARRIER_ERROR';
}
