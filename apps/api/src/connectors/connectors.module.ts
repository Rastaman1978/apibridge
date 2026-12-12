import { Module } from '@nestjs/common';
import { OpenMeteoConnector } from './adapters/open-meteo.connector';
import { ConnectorsController } from './connectors.controller';

@Module({
  controllers: [ConnectorsController],
  providers: [OpenMeteoConnector],
  exports: [OpenMeteoConnector],
})
export class ConnectorsModule {}