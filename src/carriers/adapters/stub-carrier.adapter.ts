import type { Quote, QuoteRequest } from '../../quotes/quote.types';
import type { CarrierAdapter } from '../carrier-adapter';

/**
 * Adapter provisório com cotações fixas. Serve para desenvolver a cotação
 * antes dos adapters reais e do simulador ficarem prontos.
 */
export class StubCarrierAdapter implements CarrierAdapter {
  constructor(
    readonly id: string,
    private readonly quotes: Omit<Quote, 'carrier'>[],
  ) {}

  async quote(_request: QuoteRequest): Promise<Quote[]> {
    return this.quotes.map((quote) => ({ carrier: this.id, ...quote }));
  }
}
