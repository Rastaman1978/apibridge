import { AggregationService } from './aggregation.service';
import { InsufficientSourcesError } from './domain/aggregator';
import { CoinGeckoConnector } from '../connectors/adapters/coingecko.connector';
import { BinanceConnector } from '../connectors/adapters/binance.connector';
import { CoinbaseConnector } from '../connectors/adapters/coinbase.connector';

// Conector falso: devuelve un número, o falla si recibe un Error.
function fakeConnector(name: string, behavior: number | Error) {
  return {
    metadata: { name, type: 'input', tier: 'free' },
    fetch: jest.fn().mockImplementation(() =>
      behavior instanceof Error
        ? Promise.reject(behavior)
        : Promise.resolve({
            connector: name,
            value: behavior,
            unit: 'USD',
            fetchedAt: new Date().toISOString(),
            latencyMs: 1,
          }),
    ),
    healthCheck: jest.fn().mockResolvedValue(true),
  };
}

function buildService(
  gecko: number | Error,
  binance: number | Error,
  coinbase: number | Error,
) {
  return new AggregationService(
    fakeConnector('coingecko', gecko) as unknown as CoinGeckoConnector,
    fakeConnector('binance', binance) as unknown as BinanceConnector,
    fakeConnector('coinbase', coinbase) as unknown as CoinbaseConnector,
  );
}

describe('AggregationService.btcUsd', () => {
  it('devuelve la mediana cuando las tres fuentes responden', async () => {
    const service = buildService(45668, 45684.7, 45649.33);
    const report = await service.btcUsd();

    expect(report.value).toBe(45668);
    expect(report.participants).toHaveLength(3);
    expect(report.failed).toHaveLength(0);
    expect(report.asset).toBe('BTC');
    expect(report.unit).toBe('USD');
  });

  it('sigue funcionando si una fuente falla y la reporta en failed', async () => {
    const service = buildService(100, new Error('timeout'), 102);
    const report = await service.btcUsd();

    expect(report.value).toBe(101);
    expect(report.participants).toHaveLength(2);
    expect(report.failed).toEqual([{ source: 'binance', error: 'timeout' }]);
  });

  it('descarta una fuente con un valor absurdo', async () => {
    const service = buildService(100, 101, 500);
    const report = await service.btcUsd();

    expect(report.participants.map((p) => p.source)).toEqual([
      'coingecko',
      'binance',
    ]);
    expect(report.discarded.map((d) => d.source)).toEqual(['coinbase']);
  });

  it('lanza InsufficientSourcesError si fallan dos fuentes', async () => {
    const service = buildService(
      100,
      new Error('caída'),
      new Error('bloqueada'),
    );

    await expect(service.btcUsd()).rejects.toThrow(InsufficientSourcesError);
  });
});
describe('AggregationService caché', () => {
  it('no vuelve a consultar las fuentes dentro del TTL', async () => {
    const gecko = fakeConnector('coingecko', 100);
    const binance = fakeConnector('binance', 101);
    const coinbase = fakeConnector('coinbase', 102);
    const service = new AggregationService(
      gecko as unknown as CoinGeckoConnector,
      binance as unknown as BinanceConnector,
      coinbase as unknown as CoinbaseConnector,
    );

    const first = await service.btcUsd();
    const second = await service.btcUsd();

    expect(second).toBe(first);
    expect(gecko.fetch).toHaveBeenCalledTimes(1);
    expect(binance.fetch).toHaveBeenCalledTimes(1);
    expect(coinbase.fetch).toHaveBeenCalledTimes(1);
  });
});

describe('AggregationService circuit breaker', () => {
  const originalTtl = process.env.BTC_CACHE_TTL_MS;

  beforeAll(() => {
    process.env.BTC_CACHE_TTL_MS = '0';
  });

  afterAll(() => {
    if (originalTtl === undefined) {
      delete process.env.BTC_CACHE_TTL_MS;
    } else {
      process.env.BTC_CACHE_TTL_MS = originalTtl;
    }
  });

  it('abre el circuito tras 3 fallos seguidos y deja de llamar a esa fuente', async () => {
    const gecko = fakeConnector('coingecko', 100);
    const binance = fakeConnector('binance', new Error('timeout'));
    const coinbase = fakeConnector('coinbase', 102);
    const service = new AggregationService(
      gecko as unknown as CoinGeckoConnector,
      binance as unknown as BinanceConnector,
      coinbase as unknown as CoinbaseConnector,
    );

    // Tres fallos seguidos de binance: el circuito sigue cerrado y llama cada vez.
    for (let i = 0; i < 3; i++) {
      const report = await service.btcUsd();
      expect(report.failed).toEqual([{ source: 'binance', error: 'timeout' }]);
    }
    expect(binance.fetch).toHaveBeenCalledTimes(3);

    // Cuarta petición: el circuito está abierto y binance ya no se llama.
    const report = await service.btcUsd();
    expect(binance.fetch).toHaveBeenCalledTimes(3);
    expect(report.failed).toHaveLength(1);
    expect(report.failed[0].source).toBe('binance');
    expect(report.failed[0].error).toContain('Circuito abierto');

    // Las otras dos fuentes siguen funcionando y la mediana se calcula con ellas.
    expect(report.value).toBe(101);
    expect(report.participants.map((p) => p.source)).toEqual([
      'coingecko',
      'coinbase',
    ]);
  });
});
