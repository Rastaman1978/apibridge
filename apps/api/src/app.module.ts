import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ConnectorsModule } from './connectors/connectors.module';
import { AggregationModule } from './aggregation/aggregation.module';

@Module({
  imports: [ConnectorsModule, AggregationModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
