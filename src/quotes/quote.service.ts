import type { CarrierAdapter } from '../carriers/carrier-adapter';
import { toUnavailableReason } from '../carriers/carrier-errors';
import type { CarrierRegistry } from '../carriers/carrier-registry';
import type { ResilienceExecutor } from '../resilience/resilience-executor';
import { NoCarrierAvailableError } from './quote.errors';
import type { Quote, QuoteRequest, QuoteResponse, UnavailableCarrier } from './quote.types';
import { defaultSortStrategies, type QuoteSortStrategies } from './sorting/quote-sort-strategy';

/**
 * Regra de negócio da cotação: consulta todas as transportadoras registradas
 * em paralelo, junta as respostas, informa as que falharam e ordena o resultado.
 * Não conhece nenhuma transportadora concreta nem como a resiliência funciona.
 */
export class QuoteService {
  constructor(
    private readonly registry: CarrierRegistry,
    private readonly executor: ResilienceExecutor,
    private readonly sortStrategies: QuoteSortStrategies = defaultSortStrategies,
  ) {}

  async quote(request: QuoteRequest): Promise<QuoteResponse> {
    const carriers = this.registry.list();

    // allSettled: a falha de uma transportadora não cancela as outras.
    const results = await Promise.allSettled(carriers.map((carrier) => this.quoteCarrier(carrier, request)));

    const quotes: Quote[] = [];
    const unavailableCarriers: UnavailableCarrier[] = [];

    results.forEach((result, index) => {
      if (result.status === 'fulfilled') {
        quotes.push(...result.value);
      } else {
        unavailableCarriers.push({ carrier: carriers[index].id, reason: toUnavailableReason(result.reason) });
      }
    });

    if (!results.some((result) => result.status === 'fulfilled')) {
      throw new NoCarrierAvailableError(unavailableCarriers);
    }

    return {
      quotes: this.sortStrategies[request.sortBy].sort(quotes),
      unavailableCarriers,
    };
  }

  private quoteCarrier(carrier: CarrierAdapter, request: QuoteRequest): Promise<Quote[]> {
    return this.executor.execute(carrier.id, () => carrier.quote(request));
  }
}
