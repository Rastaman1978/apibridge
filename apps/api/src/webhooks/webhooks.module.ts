import { Module } from '@nestjs/common';
import { AggregationModule } from '../aggregation/aggregation.module';
import { AuthModule } from '../auth/auth.module';
import { SigningModule } from '../signing/signing.module';
import { DeliveryService } from './delivery.service';
import { WebhooksController } from './webhooks.controller';
import { WebhooksService } from './webhooks.service';

@Module({
  imports: [AuthModule, AggregationModule, SigningModule],
  controllers: [WebhooksController],
  providers: [WebhooksService, DeliveryService],
})
export class WebhooksModule {}
