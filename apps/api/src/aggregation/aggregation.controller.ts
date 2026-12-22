import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { SigningService } from '../signing/signing.service';
import { AggregationService } from './aggregation.service';
import { InsufficientSourcesError } from './domain/aggregator';

@Controller('aggregation')
export class AggregationController {
  constructor(
    private readonly service: AggregationService,
    private readonly signing: SigningService,
  ) {}

  @Get('btc-usd')
  async btcUsd() {
    try {
      const report = await this.service.btcUsd();
      return this.signing.sign(report);
    } catch (e) {
      if (e instanceof InsufficientSourcesError) {
        throw new ServiceUnavailableException(e.message);
      }
      throw e;
    }
  }
}
