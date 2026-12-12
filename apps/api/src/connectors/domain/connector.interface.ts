import { FetchResult } from './fetch-result';

export interface ConnectorMetadata {
  name: string;
  type: 'input' | 'output';
  tier: 'free' | 'paid';
  quotaLimit?: number;
}

export interface FetchParams {
  [key: string]: string | number;
}

export interface IConnector {
  readonly metadata: ConnectorMetadata;
  fetch(params: FetchParams): Promise<FetchResult>;
  healthCheck(): Promise<boolean>;
}
