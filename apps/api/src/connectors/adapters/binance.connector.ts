import { Injectable } from '@nestjs/common';
import { ConnectorMetadata, IConnector } from '../domain/connector.interface';
import { FetchResult } from '../domain/fetch-result';
import { fetchJson, parsePositiveNumber } from './http.util';

@Injectable()
export class BinanceConnector implements IConnector {
  readonly metadata: ConnectorMetadata = {
    name: 'binance',
    type: 'input',
    tier: 'free',
  };

  async fetch(): Promise<FetchResult> {
    const started = Date.now();
    const data = (await fetchJson(
      'https://api.binance.com/api/v3/ticker/price?symbol=BTCUSDT',
    )) as { price?: unknown };

    return {
      connector: this.metadata.name,
      value: parsePositiveNumber(data.price),
      unit: 'USD', // en realidad USDT, aproximadamente 1:1 con USD
      fetchedAt: new Date().toISOString(),
      latencyMs: Date.now() - started,
      raw: data,
    };
  }

  async healthCheck(): Promise<boolean> {
    try {
      await this.fetch();
      return true;
    } catch {
      return false;
    }
  }
}