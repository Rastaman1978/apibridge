import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { AggregationService } from './aggregation.service';
import { InsufficientSourcesError } from './domain/aggregator';

@Controller('aggregation')
export class AggregationController {
  constructor(private readonly service: AggregationService) {}

  @Get('btc-usd')
  async btcUsd() {
    try {
      return await this.service.btcUsd();
    } catch (e) {
      if (e instanceof InsufficientSourcesError) {
        throw new ServiceUnavailableException(e.message);
      }
      throw e;
    }
  }
}