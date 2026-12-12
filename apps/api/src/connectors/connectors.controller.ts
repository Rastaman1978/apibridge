import { BadRequestException, Controller, Get, Query } from '@nestjs/common';
import { OpenMeteoConnector } from './adapters/open-meteo.connector';
import { CoinGeckoConnector } from './adapters/coingecko.connector';
import { BinanceConnector } from './adapters/binance.connector';

@Controller('connectors')
export class ConnectorsController {
  constructor(
    private readonly openMeteo: OpenMeteoConnector,
    private readonly coingecko: CoinGeckoConnector,
    private readonly binance: BinanceConnector,
  ) {}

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
}