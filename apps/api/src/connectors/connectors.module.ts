import { Module } from '@nestjs/common';
import { OpenMeteoConnector } from './adapters/open-meteo.connector';
import { CoinGeckoConnector } from './adapters/coingecko.connector';
import { BinanceConnector } from './adapters/binance.connector';
import { CoinbaseConnector } from './adapters/coinbase.connector';
import { ConnectorsController } from './connectors.controller';

@Module({
  controllers: [ConnectorsController],
  providers: [
    OpenMeteoConnector,
    CoinGeckoConnector,
    BinanceConnector,
    CoinbaseConnector,
  ],
  exports: [
    OpenMeteoConnector,
    CoinGeckoConnector,
    BinanceConnector,
    CoinbaseConnector,
  ],
})
export class ConnectorsModule {}