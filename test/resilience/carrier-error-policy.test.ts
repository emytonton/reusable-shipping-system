import { CarrierHttpError, CarrierTimeoutError } from '../../src/carriers/carrier-errors';
import { isClientError, isRetryable } from '../../src/resilience/carrier-error-policy';

function namedError(name: string): Error {
  const error = new Error(name);
  error.name = name;
  return error;
}

describe('política de erros', () => {
  it.each([
    ['timeout da tentativa', new CarrierTimeoutError(1000), true],
    ['timeout na leitura do corpo', namedError('TimeoutError'), true],
    ['falha de rede do fetch', new TypeError('fetch failed'), true],
    ['HTTP 500', new CarrierHttpError(500), true],
    ['HTTP 503', new CarrierHttpError(503), true],
    ['HTTP 400', new CarrierHttpError(400), false],
    ['HTTP 404', new CarrierHttpError(404), false],
    ['JSON inválido', new SyntaxError('Unexpected token'), false],
    ['resposta fora do formato (Zod)', namedError('ZodError'), false],
  ])('%s: tenta de novo = %s', (_case, error, expected) => {
    expect(isRetryable(error)).toBe(expected);
  });

  it('só trata 4xx como erro do cliente', () => {
    expect(isClientError(new CarrierHttpError(400))).toBe(true);
    expect(isClientError(new CarrierHttpError(500))).toBe(false);
    expect(isClientError(new CarrierTimeoutError(1000))).toBe(false);
  });
});
