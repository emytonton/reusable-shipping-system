import express, { type Express } from 'express';
import { createDocsRouter } from './openapi/docs.routes';
import type { QuoteService } from './quotes/quote.service';
import { createQuotesRouter } from './quotes/quotes.routes';
import { errorHandler } from './shared/http/error-handler';

export interface AppDependencies {
  quoteService: QuoteService;
}

/**
 * Cria a aplicação Express. As dependências chegam por parâmetro
 * (montadas em `container.ts`), o que permite trocar implementações nos testes.
 */
export function createApp({ quoteService }: AppDependencies): Express {
  const app = express();
  app.use(express.json());

  app.use(createDocsRouter());
  app.use('/v1', createQuotesRouter(quoteService));

  app.use(errorHandler);
  return app;
}
