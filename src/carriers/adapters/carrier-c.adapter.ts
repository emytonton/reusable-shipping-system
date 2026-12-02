import { z } from 'zod';
import type { Quote, QuoteRequest } from '../../quotes/quote.types';
import type { CarrierAdapter, HttpCarrierOptions } from '../carrier-adapter';
import { toCarrierQuoteRequest } from '../carrier-quote-request';
import { postJson } from '../http-client';

/** Formato próprio da transportadora C: `{ "shipping": { "cost": "31.50", "deadlineHours": 72 } }`. */
const carrierCResponseSchema = z.object({
  shipping: z.object({
    // Valor em reais, como texto.
    cost: z.string().regex(/^\d+(\.\d{1,2})?$/),
    deadlineHours: z.number().nonnegative(),
  }),
});

/** Adapter da transportadora C: converte o texto em centavos e as horas em dias. */
export class CarrierCAdapter implements CarrierAdapter {
  readonly id = 'carrier-c';

  constructor(private readonly options: HttpCarrierOptions) {}

  async quote(request: QuoteRequest): Promise<Quote[]> {
    const raw = await postJson<unknown>(
      `${this.options.baseUrl}/quote`,
      toCarrierQuoteRequest(request),
      this.options.timeoutMs,
    );
    const { cost, deadlineHours } = carrierCResponseSchema.parse(raw).shipping;

    return [
      {
        carrier: this.id,
        service: 'standard',
        priceCents: Math.round(Number(cost) * 100),
        // Arredonda para cima, para não prometer um prazo menor que o real.
        deliveryDays: Math.ceil(deadlineHours / 24),
      },
    ];
  }
}
