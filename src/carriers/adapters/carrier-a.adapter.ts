import { z } from 'zod';
import type { Quote, QuoteRequest } from '../../quotes/quote.types';
import type { CarrierAdapter, HttpCarrierOptions } from '../carrier-adapter';
import { toCarrierQuoteRequest } from '../carrier-quote-request';
import { postJson } from '../http-client';

/** Formato próprio da transportadora A: `{ "price": 24.90, "days": 5 }` (preço em reais). */
const carrierAResponseSchema = z.object({
  price: z.number().nonnegative(),
  days: z.number().int().nonnegative(),
});

/** Adapter da transportadora A: converte reais em centavos e define o serviço. */
export class CarrierAAdapter implements CarrierAdapter {
  readonly id = 'carrier-a';

  constructor(private readonly options: HttpCarrierOptions) {}

  async quote(request: QuoteRequest): Promise<Quote[]> {
    const raw = await postJson<unknown>(
      `${this.options.baseUrl}/quote`,
      toCarrierQuoteRequest(request),
      this.options.timeoutMs,
    );
    const { price, days } = carrierAResponseSchema.parse(raw);

    return [
      {
        carrier: this.id,
        service: 'standard',
        priceCents: Math.round(price * 100),
        deliveryDays: days,
      },
    ];
  }
}
