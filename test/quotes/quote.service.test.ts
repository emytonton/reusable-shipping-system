import { CarrierTimeoutError, CarrierUnavailableError } from '../../src/carriers/carrier-errors';
import { CarrierRegistry } from '../../src/carriers/carrier-registry';
import { NoCarrierAvailableError } from '../../src/quotes/quote.errors';
import { QuoteService } from '../../src/quotes/quote.service';
import { PassThroughExecutor } from '../../src/resilience/pass-through-executor';
import { FakeCarrierAdapter } from '../support/fake-carrier-adapter';
import { aQuoteRequest } from '../support/fixtures';

function serviceWith(...adapters: FakeCarrierAdapter[]): QuoteService {
  return new QuoteService(new CarrierRegistry(adapters), new PassThroughExecutor());
}

describe('QuoteService', () => {
  it('junta as cotações de todas as transportadoras e ordena pelo critério pedido', async () => {
    const service = serviceWith(
      FakeCarrierAdapter.responding('carrier-a', { service: 'standard', priceCents: 2490, deliveryDays: 5 }),
      FakeCarrierAdapter.responding('carrier-b', { service: 'express', priceCents: 3990, deliveryDays: 2 }),
    );

    const byPrice = await service.quote(aQuoteRequest({ sortBy: 'price' }));
    const byDeadline = await service.quote(aQuoteRequest({ sortBy: 'deadline' }));

    expect(byPrice.quotes.map((q) => q.carrier)).toEqual(['carrier-a', 'carrier-b']);
    expect(byDeadline.quotes.map((q) => q.carrier)).toEqual(['carrier-b', 'carrier-a']);
    expect(byPrice.unavailableCarriers).toEqual([]);
  });

  it('devolve resposta parcial quando uma transportadora falha', async () => {
    const failing = FakeCarrierAdapter.failing('carrier-c', new CarrierUnavailableError('carrier-c', 'CIRCUIT_OPEN'));
    const service = serviceWith(
      FakeCarrierAdapter.responding('carrier-a', { service: 'standard', priceCents: 2490, deliveryDays: 5 }),
      failing,
    );

    const response = await service.quote(aQuoteRequest());

    expect(response.quotes).toEqual([{ carrier: 'carrier-a', service: 'standard', priceCents: 2490, deliveryDays: 5 }]);
    expect(response.unavailableCarriers).toEqual([{ carrier: 'carrier-c', reason: 'CIRCUIT_OPEN' }]);
  });

  it('informa o motivo de cada falha', async () => {
    const service = serviceWith(
      FakeCarrierAdapter.responding('carrier-a', { service: 'standard', priceCents: 2490, deliveryDays: 5 }),
      FakeCarrierAdapter.failing('carrier-b', new CarrierTimeoutError(1000)),
      FakeCarrierAdapter.failing('carrier-c', new Error('ECONNREFUSED')),
    );

    const { unavailableCarriers } = await service.quote(aQuoteRequest());

    expect(unavailableCarriers).toEqual([
      { carrier: 'carrier-b', reason: 'TIMEOUT' },
      { carrier: 'carrier-c', reason: 'CARRIER_ERROR' },
    ]);
  });

  it('consulta todas as transportadoras mesmo quando uma falha', async () => {
    const a = FakeCarrierAdapter.failing('carrier-a', new Error('falhou'));
    const b = FakeCarrierAdapter.responding('carrier-b', { service: 'express', priceCents: 3990, deliveryDays: 2 });

    await serviceWith(a, b).quote(aQuoteRequest());

    expect(a.calls).toHaveLength(1);
    expect(b.calls).toHaveLength(1);
  });

  it('considera respondida a transportadora que devolve lista vazia', async () => {
    const service = serviceWith(
      FakeCarrierAdapter.responding('carrier-a'),
      FakeCarrierAdapter.failing('carrier-b', new Error('falhou')),
    );

    await expect(service.quote(aQuoteRequest())).resolves.toEqual({
      quotes: [],
      unavailableCarriers: [{ carrier: 'carrier-b', reason: 'CARRIER_ERROR' }],
    });
  });

  it('lança NoCarrierAvailableError quando nenhuma transportadora responde', async () => {
    const service = serviceWith(
      FakeCarrierAdapter.failing('carrier-a', new CarrierTimeoutError(1000)),
      FakeCarrierAdapter.failing('carrier-b', new Error('falhou')),
    );

    const error = await service.quote(aQuoteRequest()).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(NoCarrierAvailableError);
    expect((error as NoCarrierAvailableError).unavailableCarriers).toEqual([
      { carrier: 'carrier-a', reason: 'TIMEOUT' },
      { carrier: 'carrier-b', reason: 'CARRIER_ERROR' },
    ]);
  });

  it('passa cada chamada pelo executor de resiliência com o id da transportadora', async () => {
    const executor = new PassThroughExecutor();
    const execute = jest.spyOn(executor, 'execute');
    const registry = new CarrierRegistry([
      FakeCarrierAdapter.responding('carrier-a', { service: 'standard', priceCents: 2490, deliveryDays: 5 }),
    ]);

    await new QuoteService(registry, executor).quote(aQuoteRequest());

    expect(execute).toHaveBeenCalledWith('carrier-a', expect.any(Function));
  });
});
