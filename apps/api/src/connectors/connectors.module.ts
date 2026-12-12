import { Module } from '@nestjs/common';
import { OpenMeteoConnector } from './adapters/open-meteo.connector';
import { CoinGeckoConnector } from './adapters/coingecko.connector';
import { ConnectorsController } from './connectors.controller';

@Module({
  controllers: [ConnectorsController],
  providers: [OpenMeteoConnector, CoinGeckoConnector],
  exports: [OpenMeteoConnector, CoinGeckoConnector],
})
export class ConnectorsModule {}