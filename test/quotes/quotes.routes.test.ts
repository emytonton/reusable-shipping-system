import request from 'supertest';
import { createApp } from '../../src/app';
import { CarrierUnavailableError } from '../../src/carriers/carrier-errors';
import { CarrierRegistry } from '../../src/carriers/carrier-registry';
import { QuoteService } from '../../src/quotes/quote.service';
import { PassThroughExecutor } from '../../src/resilience/pass-through-executor';
import { FakeCarrierAdapter } from '../support/fake-carrier-adapter';
import { aQuoteRequest } from '../support/fixtures';

function appWith(...adapters: FakeCarrierAdapter[]) {
  const carrierRegistry = new CarrierRegistry(adapters);
  const resilienceExecutor = new PassThroughExecutor();
  return createApp({
    carrierRegistry,
    resilienceExecutor,
    quoteService: new QuoteService(carrierRegistry, resilienceExecutor),
  });
}

const carrierA = () =>
  FakeCarrierAdapter.responding('carrier-a', { service: 'standard', priceCents: 2490, deliveryDays: 5 });
const carrierB = () =>
  FakeCarrierAdapter.responding('carrier-b', { service: 'express', priceCents: 3990, deliveryDays: 2 });

describe('POST /v1/quotes', () => {
  it('responde 200 com as cotações ordenadas pelo prazo', async () => {
    const response = await request(appWith(carrierA(), carrierB()))
      .post('/v1/quotes')
      .send(aQuoteRequest({ sortBy: 'deadline' }));

    expect(response.status).toBe(200);
    expect(response.body.quotes.map((q: { carrier: string }) => q.carrier)).toEqual(['carrier-b', 'carrier-a']);
  });

  it('responde 200 com resposta parcial quando uma transportadora falha', async () => {
    const response = await request(
      appWith(carrierA(), FakeCarrierAdapter.failing('carrier-c', new CarrierUnavailableError('carrier-c', 'CIRCUIT_OPEN'))),
    )
      .post('/v1/quotes')
      .send(aQuoteRequest());

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      quotes: [{ carrier: 'carrier-a', service: 'standard', priceCents: 2490, deliveryDays: 5 }],
      unavailableCarriers: [{ carrier: 'carrier-c', reason: 'CIRCUIT_OPEN' }],
    });
  });

  it('responde 503 quando nenhuma transportadora responde', async () => {
    const response = await request(
      appWith(
        FakeCarrierAdapter.failing('carrier-a', new Error('falhou')),
        FakeCarrierAdapter.failing('carrier-b', new CarrierUnavailableError('carrier-b', 'TIMEOUT')),
      ),
    )
      .post('/v1/quotes')
      .send(aQuoteRequest());

    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe('NO_CARRIER_AVAILABLE');
    expect(response.body.error.details.unavailableCarriers).toEqual([
      { carrier: 'carrier-a', reason: 'CARRIER_ERROR' },
      { carrier: 'carrier-b', reason: 'TIMEOUT' },
    ]);
  });

  describe('responde 400 para dados inválidos', () => {
    const validPackage = aQuoteRequest().packages[0];

    it.each([
      ['CEP de origem com traço', { originZipCode: '63900-000' }, 'originZipCode'],
      ['CEP de destino com 7 dígitos', { destinationZipCode: '6000000' }, 'destinationZipCode'],
      ['lista de pacotes vazia', { packages: [] }, 'packages'],
      ['peso zero', { packages: [{ ...validPackage, weightKg: 0 }] }, 'packages.0.weightKg'],
      ['altura negativa', { packages: [{ ...validPackage, heightCm: -1 }] }, 'packages.0.heightCm'],
      ['quantidade fracionada', { packages: [{ ...validPackage, quantity: 1.5 }] }, 'packages.0.quantity'],
      ['sortBy desconhecido', { sortBy: 'cheapest' }, 'sortBy'],
    ])('%s', async (_case, override, path) => {
      const adapter = carrierA();
      const response = await request(appWith(adapter))
        .post('/v1/quotes')
        .send({ ...aQuoteRequest(), ...override });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('INVALID_REQUEST');
      expect(response.body.error.details.map((d: { path: string }) => d.path)).toContain(path);
      expect(adapter.calls).toHaveLength(0);
    });

    it('JSON malformado', async () => {
      const response = await request(appWith(carrierA()))
        .post('/v1/quotes')
        .set('content-type', 'application/json')
        .send('{"originZipCode":');

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('INVALID_JSON');
    });
  });
});

describe('Rotas de status', () => {
  it('GET /health responde 200', async () => {
    const response = await request(appWith(carrierA())).get('/health');
    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
  });

  it('GET /v1/carriers lista as transportadoras e o estado do circuito', async () => {
    const response = await request(appWith(carrierA(), carrierB())).get('/v1/carriers');
    expect(response.body).toEqual({
      carriers: [
        { id: 'carrier-a', circuitState: 'CLOSED' },
        { id: 'carrier-b', circuitState: 'CLOSED' },
      ],
    });
  });
});
