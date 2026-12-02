import type { Quote } from '../../src/quotes/quote.types';
import { deadlineSortStrategy, priceSortStrategy } from '../../src/quotes/sorting/quote-sort-strategy';

const quote = (carrier: string, priceCents: number, deliveryDays: number): Quote => ({
  carrier,
  service: 'standard',
  priceCents,
  deliveryDays,
});

describe('Estratégias de ordenação', () => {
  const quotes = [quote('a', 2490, 5), quote('b', 3990, 2), quote('c', 3150, 3), quote('d', 2490, 4)];

  it('ordena pelo menor preço e desempata pelo menor prazo', () => {
    expect(priceSortStrategy.sort(quotes).map((q) => q.carrier)).toEqual(['d', 'a', 'c', 'b']);
  });

  it('ordena pelo menor prazo e desempata pelo menor preço', () => {
    const tied = [...quotes, quote('e', 1000, 2)];
    expect(deadlineSortStrategy.sort(tied).map((q) => q.carrier)).toEqual(['e', 'b', 'c', 'd', 'a']);
  });

  it('não altera a lista original', () => {
    const original = [...quotes];
    priceSortStrategy.sort(quotes);
    expect(quotes).toEqual(original);
  });
});
