import { UnsafeUrlError } from '../security/url-guard';
import { deliverWithRetry } from './delivery-retry';

const ok = { status: 200, delivered: true };
const status = (code: number) => ({ status: code, delivered: false });

describe('deliverWithRetry', () => {
  it('entrega al primer intento sin esperar', async () => {
    const send = jest.fn().mockResolvedValue(ok);
    const sleep = jest.fn().mockResolvedValue(undefined);

    const outcome = await deliverWithRetry(send, { sleep });

    expect(outcome).toEqual({
      delivered: true,
      attempts: 1,
      lastStatus: 200,
      gaveUp: 'none',
    });
    expect(sleep).not.toHaveBeenCalled();
  });

  it('reintenta tras un 500 con espera creciente y termina entregando', async () => {
    const send = jest
      .fn()
      .mockResolvedValueOnce(status(500))
      .mockResolvedValueOnce(status(503))
      .mockResolvedValueOnce(ok);
    const sleep = jest.fn().mockResolvedValue(undefined);

    const outcome = await deliverWithRetry(send, { sleep, baseDelayMs: 1000 });

    expect(outcome.delivered).toBe(true);
    expect(outcome.attempts).toBe(3);
    expect(sleep.mock.calls).toEqual([[1000], [2000]]);
  });

  it('reintenta tras un error de red', async () => {
    const send = jest
      .fn()
      .mockRejectedValueOnce(new Error('ECONNRESET'))
      .mockResolvedValueOnce(ok);
    const sleep = jest.fn().mockResolvedValue(undefined);

    const outcome = await deliverWithRetry(send, { sleep });

    expect(outcome.delivered).toBe(true);
    expect(outcome.attempts).toBe(2);
  });

  it('reintenta tras un 429', async () => {
    const send = jest
      .fn()
      .mockResolvedValueOnce(status(429))
      .mockResolvedValueOnce(ok);
    const sleep = jest.fn().mockResolvedValue(undefined);

    const outcome = await deliverWithRetry(send, { sleep });

    expect(outcome.delivered).toBe(true);
    expect(outcome.attempts).toBe(2);
  });

  it('no reintenta un 404', async () => {
    const send = jest.fn().mockResolvedValue(status(404));
    const sleep = jest.fn().mockResolvedValue(undefined);

    const outcome = await deliverWithRetry(send, { sleep });

    expect(outcome).toEqual({
      delivered: false,
      attempts: 1,
      lastStatus: 404,
      gaveUp: 'non_retryable',
    });
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('no reintenta una redirección 302', async () => {
    const send = jest.fn().mockResolvedValue(status(302));
    const sleep = jest.fn().mockResolvedValue(undefined);

    const outcome = await deliverWithRetry(send, { sleep });

    expect(outcome.gaveUp).toBe('non_retryable');
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('no reintenta una URL insegura', async () => {
    const send = jest.fn().mockRejectedValue(new UnsafeUrlError('Host no permitido'));
    const sleep = jest.fn().mockResolvedValue(undefined);

    const outcome = await deliverWithRetry(send, { sleep });

    expect(outcome.gaveUp).toBe('non_retryable');
    expect(outcome.lastError).toBe('Host no permitido');
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('se rinde tras el máximo de intentos y no espera después del último', async () => {
    const send = jest.fn().mockResolvedValue(status(503));
    const sleep = jest.fn().mockResolvedValue(undefined);

    const outcome = await deliverWithRetry(send, {
      sleep,
      maxAttempts: 4,
      baseDelayMs: 1000,
    });

    expect(outcome).toEqual({
      delivered: false,
      attempts: 4,
      lastStatus: 503,
      lastError: undefined,
      gaveUp: 'max_attempts',
    });
    expect(sleep.mock.calls).toEqual([[1000], [2000], [4000]]);
  });

  it('limita la espera al máximo configurado', async () => {
    const send = jest.fn().mockResolvedValue(status(500));
    const sleep = jest.fn().mockResolvedValue(undefined);

    await deliverWithRetry(send, {
      sleep,
      maxAttempts: 4,
      baseDelayMs: 1000,
      maxDelayMs: 1500,
    });

    expect(sleep.mock.calls).toEqual([[1000], [1500], [1500]]);
  });
});
