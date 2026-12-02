import { setTimeout as sleep } from 'node:timers/promises';

export interface RetryOptions {
  /** Total de tentativas, incluindo a primeira. */
  maxAttempts: number;
  delayMs: number;
  shouldRetry: (error: unknown) => boolean;
  onRetry?: (error: unknown, nextAttempt: number) => void;
}

/** Repete a ação após falhas passageiras, esperando `delayMs` entre as tentativas. */
export async function withRetry<T>(action: () => Promise<T>, options: RetryOptions): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await action();
    } catch (error) {
      if (attempt >= options.maxAttempts || !options.shouldRetry(error)) throw error;
      options.onRetry?.(error, attempt + 1);
      await sleep(options.delayMs);
    }
  }
}
