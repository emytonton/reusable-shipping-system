import type { Quote, SortBy } from '../quote.types';

/**
 * Padrão Strategy: cada critério de ordenação é uma estratégia independente.
 * A cotação só escolhe a estratégia pelo `sortBy`, sem saber como ela ordena.
 */
export interface QuoteSortStrategy {
  sort(quotes: readonly Quote[]): Quote[];
}

type QuoteComparator = (a: Quote, b: Quote) => number;

/** Estratégia genérica baseada em uma sequência de critérios de desempate. */
export class ComparatorSortStrategy implements QuoteSortStrategy {
  constructor(private readonly comparators: readonly QuoteComparator[]) {}

  sort(quotes: readonly Quote[]): Quote[] {
    return [...quotes].sort((a, b) => {
      for (const compare of this.comparators) {
        const result = compare(a, b);
        if (result !== 0) return result;
      }
      return 0;
    });
  }
}

const byPrice: QuoteComparator = (a, b) => a.priceCents - b.priceCents;
const byDeadline: QuoteComparator = (a, b) => a.deliveryDays - b.deliveryDays;

/** Mais barato primeiro; no empate, o mais rápido. */
export const priceSortStrategy = new ComparatorSortStrategy([byPrice, byDeadline]);

/** Mais rápido primeiro; no empate, o mais barato. */
export const deadlineSortStrategy = new ComparatorSortStrategy([byDeadline, byPrice]);

export type QuoteSortStrategies = Readonly<Record<SortBy, QuoteSortStrategy>>;

export const defaultSortStrategies: QuoteSortStrategies = {
  price: priceSortStrategy,
  deadline: deadlineSortStrategy,
};
