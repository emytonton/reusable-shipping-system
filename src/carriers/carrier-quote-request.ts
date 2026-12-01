import type { QuoteRequest } from '../quotes/quote.types';

/**
 * Corpo enviado a qualquer transportadora simulada (`POST <URL>/quote`).
 * A ordenação é responsabilidade do serviço, então `sortBy` não é enviado.
 */
export type CarrierQuoteRequest = Omit<QuoteRequest, 'sortBy'>;

export function toCarrierQuoteRequest({ originZipCode, destinationZipCode, packages }: QuoteRequest): CarrierQuoteRequest {
  return { originZipCode, destinationZipCode, packages };
}
