import type { CircuitState, ResilienceExecutor } from './resilience-executor';

/**
 * Versão provisória do executor: apenas executa a ação, sem Retry nem Circuit Breaker.
 * Permite desenvolver e testar a cotação enquanto a resiliência real é implementada.
 */
export class PassThroughExecutor implements ResilienceExecutor {
  execute<T>(_carrierId: string, action: () => Promise<T>): Promise<T> {
    return action();
  }

  getState(): CircuitState {
    return 'CLOSED';
  }
}
