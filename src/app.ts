import express, { type Express } from 'express';

/**
 * Cria a aplicação Express. As dependências chegam por parâmetro
 * (montadas em um único ponto), o que permite trocar implementações nos testes.
 */
export function createApp(): Express {
  const app = express();
  app.use(express.json());
  return app;
}
