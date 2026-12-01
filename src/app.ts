import express, { type Express } from 'express';
import type { CarrierRegistry } from './carriers/carrier-registry';
import { createCarriersRouter } from './carriers/carriers.routes';
import { createHealthRouter } from './health/health.routes';
import { createDocsRouter } from './openapi/docs.routes';
import type { QuoteService } from './quotes/quote.service';
import { createQuotesRouter } from './quotes/quotes.routes';
import type { ResilienceExecutor } from './resilience/resilience-executor';
import { errorHandler } from './shared/http/error-handler';

export interface AppDependencies {
  quoteService: QuoteService;
  carrierRegistry: CarrierRegistry;
  resilienceExecutor: ResilienceExecutor;
}

/**
 * Cria a aplicação Express. As dependências chegam por parâmetro
 * (montadas em `container.ts`), o que permite trocar implementações nos testes.
 */
export function createApp({ quoteService, carrierRegistry, resilienceExecutor }: AppDependencies): Express {
  const app = express();
  app.use(express.json());

  app.use(createHealthRouter());
  app.use(createDocsRouter());
  app.use('/v1', createQuotesRouter(quoteService));
  app.use('/v1', createCarriersRouter(carrierRegistry, resilienceExecutor));

  app.use(errorHandler);
  return app;
}
