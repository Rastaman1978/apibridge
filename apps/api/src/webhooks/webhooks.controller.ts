import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiKeyGuard } from '../auth/api-key.guard';
import type { AuthenticatedRequest } from '../auth/api-key.guard';
import { DeliveryService } from './delivery.service';
import { WebhooksService } from './webhooks.service';

@Controller('webhooks')
@UseGuards(ApiKeyGuard)
export class WebhooksController {
  constructor(
    private readonly webhooks: WebhooksService,
    private readonly delivery: DeliveryService,
  ) {}

  @Post('deliver')
  @HttpCode(200)
  deliver(@Req() req: AuthenticatedRequest) {
    return this.delivery.deliver(req.apiClient!.id);
  }

  @Post()
  register(
    @Req() req: AuthenticatedRequest,
    @Body() body: { url?: unknown } | undefined,
  ) {
    return this.webhooks.register(req.apiClient!.id, body?.url);
  }

  @Get()
  list(@Req() req: AuthenticatedRequest) {
    return this.webhooks.list(req.apiClient!.id);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.webhooks.remove(req.apiClient!.id, id);
  }
}

