import { Injectable } from '@nestjs/common';
import {
  ConnectorMetadata,
  FetchParams,
  IConnector,
} from '../domain/connector.interface';
import { FetchResult } from '../domain/fetch-result';

interface OpenMeteoResponse {
  current?: { temperature_2m?: unknown };
  current_units?: { temperature_2m?: unknown };
}

@Injectable()
export class OpenMeteoConnector implements IConnector {
  private readonly baseUrl = 'https://api.open-meteo.com/v1/forecast';

  readonly metadata: ConnectorMetadata = {
    name: 'open-meteo',
    type: 'input',
    tier: 'free',
  };

  async fetch(params: FetchParams): Promise<FetchResult> {
    const lat = Number(params.lat);
    const lon = Number(params.lon);
    if (
      !Number.isFinite(lat) || lat < -90 || lat > 90 ||
      !Number.isFinite(lon) || lon < -180 || lon > 180
    ) {
      throw new Error('Parámetros lat/lon inválidos');
    }

    const url = `${this.baseUrl}?latitude=${lat}&longitude=${lon}&current=temperature_2m`;
    const started = Date.now();

    const response = await globalThis.fetch(url, {
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) {
      throw new Error(`Open-Meteo respondió ${response.status}`);
    }

    // Nunca confiamos en la respuesta de una API externa: la validamos.
    const data = (await response.json()) as OpenMeteoResponse;
    const value = data.current?.temperature_2m;
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw new Error('Respuesta inesperada de Open-Meteo');
    }
    const unit =
      typeof data.current_units?.temperature_2m === 'string'
        ? data.current_units.temperature_2m
        : '°C';

    return {
      connector: this.metadata.name,
      value,
      unit,
      fetchedAt: new Date().toISOString(),
      latencyMs: Date.now() - started,
      raw: data,
    };
  }

  async healthCheck(): Promise<boolean> {
    try {
      await this.fetch({ lat: 6.2442, lon: -75.5812 });
      return true;
    } catch {
      return false;
    }
  }
}