import { CarrierBAdapter } from '../../src/carriers/adapters/carrier-b.adapter';
import { CarrierCAdapter } from '../../src/carriers/adapters/carrier-c.adapter';
import { aQuoteRequest } from '../support/fixtures';

const options = { baseUrl: 'http://carrier', timeoutMs: 1000 };

function mockFetch(body: unknown) {
  return jest.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json(body));
}

afterEach(() => jest.restoreAllMocks());

describe('CarrierBAdapter', () => {
  it('converte o formato da B e não envia o sortBy', async () => {
    const fetchMock = mockFetch({ valor_centavos: 3990, prazo_dias: 2 });
    const request = aQuoteRequest();

    await expect(new CarrierBAdapter(options).quote(request)).resolves.toEqual([
      { carrier: 'carrier-b', service: 'express', priceCents: 3990, deliveryDays: 2 },
    ]);

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('http://carrier/quote');
    expect(JSON.parse(init!.body as string)).toEqual({
      originZipCode: request.originZipCode,
      destinationZipCode: request.destinationZipCode,
      packages: request.packages,
    });
  });
});

describe('CarrierCAdapter', () => {
  it.each([
    ['31.50', 72, 3150, 3],
    ['19.99', 73, 1999, 4], // 73 horas são arredondadas para cima: 4 dias
    ['0.1', 24, 10, 1],
  ])('converte cost "%s" e %i horas', async (cost, deadlineHours, priceCents, deliveryDays) => {
    mockFetch({ shipping: { cost, deadlineHours } });

    await expect(new CarrierCAdapter(options).quote(aQuoteRequest())).resolves.toEqual([
      { carrier: 'carrier-c', service: 'standard', priceCents, deliveryDays },
    ]);
  });
});

describe.each([
  ['B', () => new CarrierBAdapter(options)],
  ['C', () => new CarrierCAdapter(options)],
])('Adapter da %s', (_name, createAdapter) => {
  it.each([
    ['outro formato', { outro: 'formato' }],
    ['preço com sinal', { valor_centavos: -1, prazo_dias: 2, shipping: { cost: '-1', deadlineHours: 24 } }],
  ])('rejeita resposta com %s', async (_case, body) => {
    mockFetch(body);
    await expect(createAdapter().quote(aQuoteRequest())).rejects.toThrow();
  });
});
