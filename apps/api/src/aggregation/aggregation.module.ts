import { Module } from '@nestjs/common';
import { ConnectorsModule } from '../connectors/connectors.module';
import { AggregationController } from './aggregation.controller';
import { AggregationService } from './aggregation.service';

@Module({
  imports: [ConnectorsModule],
  controllers: [AggregationController],
  providers: [AggregationService],
})
export class AggregationModule {}