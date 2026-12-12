import { BadRequestException, Controller, Get, Query } from '@nestjs/common';
import { OpenMeteoConnector } from './adapters/open-meteo.connector';
import { CoinGeckoConnector } from './adapters/coingecko.connector';
import { BinanceConnector } from './adapters/binance.connector';
import { CoinbaseConnector } from './adapters/coinbase.connector';
import { IConnector } from './domain/connector.interface';

@Controller('connectors')
export class ConnectorsController {
  private readonly btcSources: IConnector[];

  constructor(
    private readonly openMeteo: OpenMeteoConnector,
    private readonly coingecko: CoinGeckoConnector,
    private readonly binance: BinanceConnector,
    private readonly coinbase: CoinbaseConnector,
  ) {
    this.btcSources = [coingecko, binance, coinbase];
  }

  @Get('open-meteo')
  async openMeteoTest(@Query('lat') lat: string, @Query('lon') lon: string) {
    try {
      return await this.openMeteo.fetch({ lat, lon });
    } catch (e) {
      throw new BadRequestException((e as Error).message);
    }
  }

  @Get('coingecko')
  async coingeckoTest() {
    try {
      return await this.coingecko.fetch();
    } catch (e) {
      throw new BadRequestException((e as Error).message);
    }
  }

  @Get('binance')
  async binanceTest() {
    try {
      return await this.binance.fetch();
    } catch (e) {
      throw new BadRequestException((e as Error).message);
    }
  }

  @Get('coinbase')
  async coinbaseTest() {
    try {
      return await this.coinbase.fetch();
    } catch (e) {
      throw new BadRequestException((e as Error).message);
    }
  }

  // Temporal: consulta las tres fuentes a la vez. Luego lo reemplaza la agregación.
  @Get('btc-usd')
  async btcUsd() {
    const settled = await Promise.allSettled(
      this.btcSources.map((s) => s.fetch({})),
    );
    return settled.map((r, i) =>
      r.status === 'fulfilled'
        ? {
            source: this.btcSources[i].metadata.name,
            ok: true,
            value: r.value.value,
            latencyMs: r.value.latencyMs,
          }
        : {
            source: this.btcSources[i].metadata.name,
            ok: false,
            error: (r.reason as Error).message,
          },
    );
  }
}