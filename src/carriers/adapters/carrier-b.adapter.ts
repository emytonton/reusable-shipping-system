import { z } from 'zod';
import type { Quote, QuoteRequest } from '../../quotes/quote.types';
import type { CarrierAdapter, HttpCarrierOptions } from '../carrier-adapter';
import { toCarrierQuoteRequest } from '../carrier-quote-request';
import { postJson } from '../http-client';

/** Formato próprio da transportadora B: `{ "valor_centavos": 3990, "prazo_dias": 2 }`. */
const carrierBResponseSchema = z.object({
  valor_centavos: z.number().int().nonnegative(),
  prazo_dias: z.number().int().nonnegative(),
});

/** Adapter da transportadora B: o valor já vem em centavos; só os nomes dos campos mudam. */
export class CarrierBAdapter implements CarrierAdapter {
  readonly id = 'carrier-b';

  constructor(private readonly options: HttpCarrierOptions) {}

  async quote(request: QuoteRequest): Promise<Quote[]> {
    const raw = await postJson<unknown>(
      `${this.options.baseUrl}/quote`,
      toCarrierQuoteRequest(request),
      this.options.timeoutMs,
    );
    const { valor_centavos, prazo_dias } = carrierBResponseSchema.parse(raw);

    return [
      {
        carrier: this.id,
        service: 'express',
        priceCents: valor_centavos,
        deliveryDays: prazo_dias,
      },
    ];
  }
}
