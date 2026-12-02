import { setTimeout as sleep } from 'node:timers/promises';
import { CarrierHttpError, CarrierUnavailableError, toUnavailableReason } from '../../src/carriers/carrier-errors';
import type { ResilienceConfig } from '../../src/config';
import { CircuitBreakerExecutor } from '../../src/resilience/circuit-breaker-executor';

// Os mesmos valores do .env.example, com esperas curtas para os testes rodarem rápido.
const config: ResilienceConfig = {
  attemptTimeoutMs: 1000,
  retryMaxAttempts: 2,
  retryDelayMs: 1,
  circuitTimeoutMs: 3000,
  errorThresholdPercentage: 50,
  volumeThreshold: 3,
  rollingCountTimeoutMs: 30000,
  resetTimeoutMs: 100,
};

describe('CircuitBreakerExecutor', () => {
  let executor: CircuitBreakerExecutor;
  let logs: string[];

  beforeEach(() => {
    logs = [];
    executor = new CircuitBreakerExecutor(config, (message) => logs.push(message));
  });
  afterEach(() => executor.shutdown());

  const failing = (status = 503) => jest.fn().mockRejectedValue(new CarrierHttpError(status));

  async function openCircuit(carrierId = 'carrier-c') {
    const action = failing();
    for (let i = 0; i < config.volumeThreshold; i++) {
      await expect(executor.execute(carrierId, action)).rejects.toBeInstanceOf(CarrierHttpError);
    }
    return action;
  }

  it('tenta de novo em 5xx e devolve o resultado da segunda tentativa', async () => {
    const action = jest.fn().mockRejectedValueOnce(new CarrierHttpError(503)).mockResolvedValue('ok');

    await expect(executor.execute('carrier-c', action)).resolves.toBe('ok');
    expect(action).toHaveBeenCalledTimes(2);
  });

  it('não tenta de novo em 4xx e não abre o circuito', async () => {
    const action = failing(400);

    for (let i = 0; i < 5; i++) {
      await expect(executor.execute('carrier-c', action)).rejects.toMatchObject({ status: 400 });
    }
    expect(action).toHaveBeenCalledTimes(5);
    expect(executor.getState('carrier-c')).toBe('CLOSED');
  });

  it('conta as tentativas de uma cotação como uma chamada e abre na terceira falha', async () => {
    const action = failing();

    for (const expected of ['CLOSED', 'CLOSED', 'OPEN']) {
      await expect(executor.execute('carrier-c', action)).rejects.toBeInstanceOf(CarrierHttpError);
      expect(executor.getState('carrier-c')).toBe(expected);
    }
    expect(action).toHaveBeenCalledTimes(6); // 3 chamadas x 2 tentativas
  });

  it('com o circuito aberto, falha na hora com CIRCUIT_OPEN e não chama a transportadora', async () => {
    const action = await openCircuit();
    action.mockClear();

    const error = await executor.execute('carrier-c', action).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(CarrierUnavailableError);
    expect(toUnavailableReason(error)).toBe('CIRCUIT_OPEN');
    expect(action).not.toHaveBeenCalled();
  });

  it('mantém um circuito separado por transportadora', async () => {
    await openCircuit('carrier-c');

    await expect(executor.execute('carrier-b', async () => 'ok')).resolves.toBe('ok');
    expect(executor.getState('carrier-c')).toBe('OPEN');
    expect(executor.getState('carrier-b')).toBe('CLOSED');
  });

  it('fica meio-aberto após o tempo de espera e fecha quando o teste dá certo', async () => {
    await openCircuit();
    await sleep(config.resetTimeoutMs + 50);
    expect(executor.getState('carrier-c')).toBe('HALF_OPEN');

    await expect(executor.execute('carrier-c', async () => 'ok')).resolves.toBe('ok');
    expect(executor.getState('carrier-c')).toBe('CLOSED');
    expect(logs.filter((log) => log.includes('circuito'))).toEqual([
      '[carrier-c] circuito OPEN',
      '[carrier-c] circuito HALF_OPEN',
      '[carrier-c] circuito CLOSED',
    ]);
  });

  it('volta a abrir quando o teste do meio-aberto falha', async () => {
    const action = await openCircuit();
    await sleep(config.resetTimeoutMs + 50);

    await expect(executor.execute('carrier-c', action)).rejects.toBeInstanceOf(CarrierHttpError);
    expect(executor.getState('carrier-c')).toBe('OPEN');
  });

  it('devolve TIMEOUT quando o tempo total se esgota', async () => {
    const fast = new CircuitBreakerExecutor({ ...config, circuitTimeoutMs: 20 }, () => {});
    try {
      const error = await fast.execute('carrier-c', () => sleep(100)).catch((e: unknown) => e);
      expect(toUnavailableReason(error)).toBe('TIMEOUT');
    } finally {
      fast.shutdown();
    }
  });
});
