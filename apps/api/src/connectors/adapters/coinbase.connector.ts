import { Injectable } from '@nestjs/common';
import { ConnectorMetadata, IConnector } from '../domain/connector.interface';
import { FetchResult } from '../domain/fetch-result';
import { fetchJson, parsePositiveNumber } from './http.util';

@Injectable()
export class CoinbaseConnector implements IConnector {
  readonly metadata: ConnectorMetadata = {
    name: 'coinbase',
    type: 'input',
    tier: 'free',
  };

  async fetch(): Promise<FetchResult> {
    const started = Date.now();
    const data = (await fetchJson(
      'https://api.coinbase.com/v2/prices/BTC-USD/spot',
    )) as { data?: { amount?: unknown } };

    return {
      connector: this.metadata.name,
      value: parsePositiveNumber(data.data?.amount),
      unit: 'USD',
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