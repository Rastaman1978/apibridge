import { TtlCache } from './ttl-cache';

describe('TtlCache', () => {
  it('reutiliza el valor dentro del TTL', async () => {
    let t = 0;
    const cache = new TtlCache<number>(1000, () => t);
    const loader = jest.fn().mockResolvedValue(42);

    expect(await cache.getOrLoad(loader)).toBe(42);
    t = 999;
    expect(await cache.getOrLoad(loader)).toBe(42);
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it('vuelve a cargar cuando vence el TTL', async () => {
    let t = 0;
    const cache = new TtlCache<number>(1000, () => t);
    const loader = jest
      .fn()
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(2);

    expect(await cache.getOrLoad(loader)).toBe(1);
    t = 1000;
    expect(await cache.getOrLoad(loader)).toBe(2);
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it('comparte una sola carga entre peticiones simultáneas', async () => {
    const cache = new TtlCache<number>(1000);
    const loader = jest.fn(
      () => new Promise<number>((resolve) => setTimeout(() => resolve(7), 10)),
    );

    const results = await Promise.all([
      cache.getOrLoad(loader),
      cache.getOrLoad(loader),
      cache.getOrLoad(loader),
    ]);

    expect(results).toEqual([7, 7, 7]);
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it('no guarda los fallos: la siguiente petición reintenta', async () => {
    const cache = new TtlCache<number>(1000);
    const loader = jest
      .fn()
      .mockRejectedValueOnce(new Error('falló'))
      .mockResolvedValueOnce(5);

    await expect(cache.getOrLoad(loader)).rejects.toThrow('falló');
    expect(await cache.getOrLoad(loader)).toBe(5);
    expect(loader).toHaveBeenCalledTimes(2);
  });
});
