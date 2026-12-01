export type CircuitState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

/**
 * Executa a chamada a uma transportadora aplicando os padrões de resiliência
 * (Circuit Breaker → Retry → chamada HTTP).
 *
 * Contrato: quando a chamada não puder ser concluída, `execute` rejeita com
 * `CarrierUnavailableError` (ou com um erro que `toUnavailableReason` saiba converter).
 * Cada transportadora tem um circuito próprio, mantido entre as requisições.
 */
export interface ResilienceExecutor {
  execute<T>(carrierId: string, action: () => Promise<T>): Promise<T>;
  getState(carrierId: string): CircuitState;
}
