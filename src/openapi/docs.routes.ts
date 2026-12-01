import { Router } from 'express';
import swaggerUi from 'swagger-ui-express';
import { openApiDocument } from './openapi';

/**
 * `GET /docs` abre o Swagger UI.
 * `GET /openapi.json` entrega o contrato bruto, para gerar clientes em qualquer linguagem.
 */
export function createDocsRouter(): Router {
  const router = Router();
  router.get('/openapi.json', (_req, res) => {
    res.json(openApiDocument);
  });
  router.use('/docs', swaggerUi.serve, swaggerUi.setup(openApiDocument));
  return router;
}
