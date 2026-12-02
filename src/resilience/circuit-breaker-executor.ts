import CircuitBreaker from 'opossum';
import { CarrierUnavailableError } from '../carriers/carrier-errors';
import type { ResilienceConfig } from '../config';
import { isClientError, isRetryable } from './carrier-error-policy';
import type { CircuitState, ResilienceExecutor } from './resilience-executor';
import { withRetry } from './retry';

type Action = () => Promise<unknown>;
type Logger = (message: string) => void;

/**
 * Executor real da resiliência: Circuit Breaker → Retry → chamada HTTP.
 *
 * - Cada transportadora tem um circuito próprio, guardado no Map e mantido entre as requisições.
 * - O Retry fica dentro do circuito: as tentativas de uma cotação contam como uma chamada,
 *   e com o circuito aberto nenhuma tentativa é feita.
 */
export class CircuitBreakerExecutor implements ResilienceExecutor {
  private readonly breakers = new Map<string, CircuitBreaker<[Action], unknown>>();

  constructor(
    private readonly config: ResilienceConfig,
    private readonly log: Logger = console.log,
  ) {}

  async execute<T>(carrierId: string, action: () => Promise<T>): Promise<T> {
    try {
      return (await this.getBreaker(carrierId).fire(action)) as T;
    } catch (error) {
      throw toUnavailableError(carrierId, error);
    }
  }

  getState(carrierId: string): CircuitState {
    const breaker = this.breakers.get(carrierId);
    if (breaker?.opened) return 'OPEN';
    if (breaker?.halfOpen) return 'HALF_OPEN';
    return 'CLOSED';
  }

  /** Encerra os timers internos dos circuitos. */
  shutdown(): void {
    this.breakers.forEach((breaker) => breaker.shutdown());
    this.breakers.clear();
  }

  private getBreaker(carrierId: string): CircuitBreaker<[Action], unknown> {
    const existing = this.breakers.get(carrierId);
    if (existing) return existing;

    const { config } = this;
    const breaker = new CircuitBreaker<[Action], unknown>(
      (action) =>
        withRetry(action, {
          maxAttempts: config.retryMaxAttempts,
          delayMs: config.retryDelayMs,
          shouldRetry: isRetryable,
          onRetry: (error, attempt) => this.log(`[${carrierId}] tentativa ${attempt}: ${(error as Error).message}`),
        }),
      {
        name: carrierId,
        timeout: config.circuitTimeoutMs,
        // O circuito abre quando a taxa de falhas passa deste valor (com 50%, abre a partir de 51%).
        errorThresholdPercentage: config.errorThresholdPercentage,
        volumeThreshold: config.volumeThreshold,
        rollingCountTimeout: config.rollingCountTimeoutMs,
        resetTimeout: config.resetTimeoutMs,
        // true = o erro volta para quem chamou, mas não conta como falha do circuito.
        errorFilter: isClientError,
      },
    );

    breaker.on('open', () => this.log(`[${carrierId}] circuito OPEN`));
    breaker.on('halfOpen', () => this.log(`[${carrierId}] circuito HALF_OPEN`));
    breaker.on('close', () => this.log(`[${carrierId}] circuito CLOSED`));

    this.breakers.set(carrierId, breaker);
    return breaker;
  }
}

/** Converte os erros do Opossum no erro do contrato. Os demais seguem como estão. */
function toUnavailableError(carrierId: string, error: unknown): unknown {
  const code = (error as { code?: string } | null)?.code;
  if (code === 'EOPENBREAKER') return new CarrierUnavailableError(carrierId, 'CIRCUIT_OPEN', { cause: error });
  if (code === 'ETIMEDOUT') return new CarrierUnavailableError(carrierId, 'TIMEOUT', { cause: error });
  return error;
}
