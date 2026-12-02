import type { AppDependencies } from './app';
import type { CarrierAdapter } from './carriers/carrier-adapter';
import { carrierAdapterFactories } from './carriers/carrier-adapter-factories';
import { CarrierRegistry } from './carriers/carrier-registry';
import type { AppConfig } from './config';
import { QuoteService } from './quotes/quote.service';
import { CircuitBreakerExecutor } from './resilience/circuit-breaker-executor';

/** Cria os adapters das transportadoras que têm URL configurada no ambiente. */
function buildAdapters(config: AppConfig): CarrierAdapter[] {
  return config.carriers.flatMap(({ id, url }) => {
    const factory = carrierAdapterFactories[id];
    if (!factory) {
      console.warn(`[config] ${id} tem URL configurada, mas não há Adapter registrado. Ignorando.`);
      return [];
    }
    return [factory({ baseUrl: url, timeoutMs: config.resilience.attemptTimeoutMs })];
  });
}

/**
 * Raiz de composição: o único lugar que conhece as implementações concretas.
 * Todo o resto do serviço depende só de interfaces.
 */
export function buildDependencies(config: AppConfig): AppDependencies {
  const carrierRegistry = new CarrierRegistry(buildAdapters(config));

  // Uma única instância: os circuitos precisam continuar os mesmos entre as requisições.
  const resilienceExecutor = new CircuitBreakerExecutor(config.resilience);

  return {
    carrierRegistry,
    resilienceExecutor,
    quoteService: new QuoteService(carrierRegistry, resilienceExecutor),
  };
}
