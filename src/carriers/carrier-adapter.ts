import type { Quote, QuoteRequest } from '../quotes/quote.types';

/**
 * Interface comum das transportadoras (padrão Adapter).
 * Cada transportadora tem um formato próprio de resposta; o adapter
 * converte esse formato para `Quote`, que é o único que o resto do serviço conhece.
 */
export interface CarrierAdapter {
  readonly id: string;
  quote(request: QuoteRequest): Promise<Quote[]>;
}

/** Opções comuns dos adapters que chamam uma transportadora por HTTP. */
export interface HttpCarrierOptions {
  baseUrl: string;
  /** Timeout de cada tentativa. */
  timeoutMs: number;
}
