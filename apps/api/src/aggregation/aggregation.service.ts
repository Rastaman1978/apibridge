import { Injectable } from '@nestjs/common';
import { BinanceConnector } from '../connectors/adapters/binance.connector';
import { CoinbaseConnector } from '../connectors/adapters/coinbase.connector';
import { CoinGeckoConnector } from '../connectors/adapters/coingecko.connector';
import { IConnector } from '../connectors/domain/connector.interface';
import { TtlCache } from '../cache/ttl-cache';
import { CircuitBreaker } from '../resilience/circuit-breaker';
import {
  aggregateMedian,
  AggregationResult,
  SourceValue,
} from './domain/aggregator';

export interface PriceReport extends AggregationResult {
  asset: string;
  unit: string;
  generatedAt: string;
  failed: { source: string; error: string }[];
}

@Injectable()
export class AggregationService {
  private readonly btcSources: IConnector[];
  private readonly btcCache = new TtlCache<PriceReport>(
    Number(process.env.BTC_CACHE_TTL_MS ?? 10_000),
  );
  // Un circuit breaker por fuente: si una falla, las demás siguen funcionando.
  private readonly breakers = new Map<string, CircuitBreaker>();

  constructor(
    coingecko: CoinGeckoConnector,
    binance: BinanceConnector,
    coinbase: CoinbaseConnector,
  ) {
    this.btcSources = [coingecko, binance, coinbase];
    for (const source of this.btcSources) {
      this.breakers.set(
        source.metadata.name,
        new CircuitBreaker({ failureThreshold: 3, cooldownMs: 30_000 }),
      );
    }
  }

  // Los fallos (por ejemplo, fuentes insuficientes) no se guardan en caché.
  btcUsd(): Promise<PriceReport> {
    return this.btcCache.getOrLoad(() => this.computeBtcUsd());
  }

  private async computeBtcUsd(): Promise<PriceReport> {
    const settled = await Promise.allSettled(
      this.btcSources.map((s) =>
        this.breakers.get(s.metadata.name)!.execute(() => s.fetch({})),
      ),
    );

    const values: SourceValue[] = [];
    const failed: { source: string; error: string }[] = [];

    settled.forEach((r, i) => {
      const source = this.btcSources[i].metadata.name;
      if (r.status === 'fulfilled') {
        values.push({ source, value: r.value.value });
      } else {
        failed.push({ source, error: (r.reason as Error).message });
      }
    });

    const result = aggregateMedian(values, {
      minSources: 2,
      maxDeviation: 0.02,
    });

    return {
      ...result,
      asset: 'BTC',
      unit: 'USD',
      generatedAt: new Date().toISOString(),
      failed,
    };
  }
}
