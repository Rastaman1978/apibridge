import { Injectable } from '@nestjs/common';
import { BinanceConnector } from '../connectors/adapters/binance.connector';
import { CoinbaseConnector } from '../connectors/adapters/coinbase.connector';
import { CoinGeckoConnector } from '../connectors/adapters/coingecko.connector';
import { IConnector } from '../connectors/domain/connector.interface';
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

  constructor(
    coingecko: CoinGeckoConnector,
    binance: BinanceConnector,
    coinbase: CoinbaseConnector,
  ) {
    this.btcSources = [coingecko, binance, coinbase];
  }

  async btcUsd(): Promise<PriceReport> {
    const settled = await Promise.allSettled(
      this.btcSources.map((s) => s.fetch({})),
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