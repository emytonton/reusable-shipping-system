import type { CarrierAdapter } from '../../src/carriers/carrier-adapter';
import type { Quote, QuoteRequest } from '../../src/quotes/quote.types';

type QuoteData = Omit<Quote, 'carrier'>;

/** Adapter falso para os testes: devolve cotações fixas ou falha com o erro informado. */
export class FakeCarrierAdapter implements CarrierAdapter {
  readonly calls: QuoteRequest[] = [];

  private constructor(
    readonly id: string,
    private readonly outcome: { quotes: QuoteData[] } | { error: unknown },
  ) {}

  static responding(id: string, ...quotes: QuoteData[]): FakeCarrierAdapter {
    return new FakeCarrierAdapter(id, { quotes });
  }

  static failing(id: string, error: unknown): FakeCarrierAdapter {
    return new FakeCarrierAdapter(id, { error });
  }

  async quote(request: QuoteRequest): Promise<Quote[]> {
    this.calls.push(request);
    if ('error' in this.outcome) throw this.outcome.error;
    return this.outcome.quotes.map((quote) => ({ carrier: this.id, ...quote }));
  }
}
