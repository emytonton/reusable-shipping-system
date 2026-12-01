import { Router } from 'express';
import type { ResilienceExecutor } from '../resilience/resilience-executor';
import type { CarrierRegistry } from './carrier-registry';

/** `GET /v1/carriers`: lista as transportadoras ativas e o estado do circuito de cada uma. */
export function createCarriersRouter(registry: CarrierRegistry, executor: ResilienceExecutor): Router {
  const router = Router();

  router.get('/carriers', (_req, res) => {
    const carriers = registry.list().map(({ id }) => ({ id, circuitState: executor.getState(id) }));
    res.json({ carriers });
  });

  return router;
}
