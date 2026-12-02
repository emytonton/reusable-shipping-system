import { withRetry } from '../../src/resilience/retry';

describe('withRetry', () => {
  const options = { maxAttempts: 3, delayMs: 1, shouldRetry: () => true };

  it('para no primeiro sucesso', async () => {
    const action = jest.fn().mockRejectedValueOnce(new Error('falha')).mockResolvedValue('ok');

    await expect(withRetry(action, options)).resolves.toBe('ok');
    expect(action).toHaveBeenCalledTimes(2);
  });

  it('desiste depois do número máximo de tentativas', async () => {
    const action = jest.fn().mockRejectedValue(new Error('falha'));

    await expect(withRetry(action, options)).rejects.toThrow('falha');
    expect(action).toHaveBeenCalledTimes(3);
  });

  it('não repete quando shouldRetry recusa', async () => {
    const action = jest.fn().mockRejectedValue(new Error('definitivo'));

    await expect(withRetry(action, { ...options, shouldRetry: () => false })).rejects.toThrow('definitivo');
    expect(action).toHaveBeenCalledTimes(1);
  });
});
