import { Router } from 'express';

/** `GET /health`: informa se a API está no ar (usado pelo Docker e por monitoramento). */
export function createHealthRouter(): Router {
  const router = Router();

  router.get('/health', (_req, res) => {
    res.json({ status: 'ok', uptimeSeconds: Math.round(process.uptime()) });
  });

  return router;
}
