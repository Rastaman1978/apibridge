import { Injectable } from '@nestjs/common';
import { ConnectorMetadata, IConnector } from '../domain/connector.interface';
import { FetchResult } from '../domain/fetch-result';
import { fetchJson, parsePositiveNumber } from './http.util';

@Injectable()
export class CoinGeckoConnector implements IConnector {
  readonly metadata: ConnectorMetadata = {
    name: 'coingecko',
    type: 'input',
    tier: 'free',
  };

  async fetch(): Promise<FetchResult> {
    const started = Date.now();
    const data = (await fetchJson(
      'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd',
    )) as { bitcoin?: { usd?: unknown } };

    return {
      connector: this.metadata.name,
      value: parsePositiveNumber(data.bitcoin?.usd),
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