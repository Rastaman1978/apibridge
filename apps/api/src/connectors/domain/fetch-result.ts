export interface FetchResult {
  connector: string;
  value: number;
  unit: string;
  fetchedAt: string; // ISO 8601
  latencyMs: number;
  raw?: unknown;
}