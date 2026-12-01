import type { AppDependencies } from './app';
import { StubCarrierAdapter } from './carriers/adapters/stub-carrier.adapter';
import { CarrierRegistry } from './carriers/carrier-registry';
import type { AppConfig } from './config';
import { QuoteService } from './quotes/quote.service';
import { PassThroughExecutor } from './resilience/pass-through-executor';

/**
 * Raiz de composição: o único lugar que conhece as implementações concretas.
 * Todo o resto do serviço depende só de interfaces.
 */
export function buildDependencies(_config: AppConfig): AppDependencies {
  // Provisório: adapters com valores fixos e executor sem resiliência.
  const registry = new CarrierRegistry([
    new StubCarrierAdapter('carrier-a', [{ service: 'standard', priceCents: 2490, deliveryDays: 5 }]),
    new StubCarrierAdapter('carrier-b', [{ service: 'express', priceCents: 3990, deliveryDays: 2 }]),
    new StubCarrierAdapter('carrier-c', [{ service: 'economy', priceCents: 3150, deliveryDays: 3 }]),
  ]);
  const executor = new PassThroughExecutor();

  return { quoteService: new QuoteService(registry, executor) };
}
