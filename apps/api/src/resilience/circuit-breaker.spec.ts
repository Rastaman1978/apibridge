import { CircuitBreaker, CircuitOpenError } from './circuit-breaker';

const options = { failureThreshold: 2, cooldownMs: 1000 };
const fail = () => Promise.reject(new Error('falló'));
const ok = () => Promise.resolve('ok');

describe('CircuitBreaker', () => {
  it('sigue cerrado mientras no llegue al umbral de fallos', async () => {
    const breaker = new CircuitBreaker(options, () => 0);
    await expect(breaker.execute(fail)).rejects.toThrow('falló');
    expect(breaker.state).toBe('closed');
  });

  it('se abre tras los fallos seguidos y rechaza sin llamar a la fuente', async () => {
    const breaker = new CircuitBreaker(options, () => 0);
    await expect(breaker.execute(fail)).rejects.toThrow('falló');
    await expect(breaker.execute(fail)).rejects.toThrow('falló');
    expect(breaker.state).toBe('open');

    const fn = jest.fn(ok);
    await expect(breaker.execute(fn)).rejects.toThrow(CircuitOpenError);
    expect(fn).not.toHaveBeenCalled();
  });

  it('un éxito reinicia el contador de fallos', async () => {
    const breaker = new CircuitBreaker(options, () => 0);
    await expect(breaker.execute(fail)).rejects.toThrow('falló');
    await breaker.execute(ok);
    await expect(breaker.execute(fail)).rejects.toThrow('falló');
    expect(breaker.state).toBe('closed');
  });

  it('tras la pausa permite una prueba y, si sale bien, se cierra', async () => {
    let t = 0;
    const breaker = new CircuitBreaker(options, () => t);
    await expect(breaker.execute(fail)).rejects.toThrow('falló');
    await expect(breaker.execute(fail)).rejects.toThrow('falló');

    t = 999;
    expect(breaker.state).toBe('open');
    t = 1000;
    expect(breaker.state).toBe('half_open');

    expect(await breaker.execute(ok)).toBe('ok');
    expect(breaker.state).toBe('closed');
  });

  it('si la prueba falla, vuelve a abrirse', async () => {
    let t = 0;
    const breaker = new CircuitBreaker(options, () => t);
    await expect(breaker.execute(fail)).rejects.toThrow('falló');
    await expect(breaker.execute(fail)).rejects.toThrow('falló');

    t = 1000;
    await expect(breaker.execute(fail)).rejects.toThrow('falló');
    expect(breaker.state).toBe('open');
  });

  it('en half_open solo deja pasar una llamada de prueba a la vez', async () => {
    let t = 0;
    const breaker = new CircuitBreaker(options, () => t);
    await expect(breaker.execute(fail)).rejects.toThrow('falló');
    await expect(breaker.execute(fail)).rejects.toThrow('falló');
    t = 1000;

    let resolveTrial: (value: string) => void = () => undefined;
    const pending = new Promise<string>((resolve) => {
      resolveTrial = resolve;
    });

    const trial = breaker.execute(() => pending);
    await expect(breaker.execute(ok)).rejects.toThrow(CircuitOpenError);

    resolveTrial('ok');
    await trial;
    expect(breaker.state).toBe('closed');
  });
});
