import type { QuoteRequest } from '../../src/quotes/quote.types';

export function aQuoteRequest(overrides: Partial<QuoteRequest> = {}): QuoteRequest {
  return {
    originZipCode: '63900000',
    destinationZipCode: '60000000',
    packages: [{ weightKg: 1.5, heightCm: 10, widthCm: 20, lengthCm: 30, quantity: 1 }],
    sortBy: 'price',
    ...overrides,
  };
}
