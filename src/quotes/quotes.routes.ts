import { Router } from 'express';
import { quoteRequestSchema } from './quote.schemas';
import type { QuoteService } from './quote.service';

/** Rotas HTTP da cotação. Só valida a entrada e delega para o `QuoteService`. */
export function createQuotesRouter(quoteService: QuoteService): Router {
  const router = Router();

  router.post('/quotes', async (req, res) => {
    const request = quoteRequestSchema.parse(req.body);
    res.status(200).json(await quoteService.quote(request));
  });

  return router;
}
