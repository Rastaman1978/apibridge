import {
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { AggregationService } from '../aggregation/aggregation.service';
import { InsufficientSourcesError } from '../aggregation/domain/aggregator';
import { PrismaService } from '../prisma/prisma.service';
import { SigningService } from '../signing/signing.service';
import { sendWebhook } from './webhook-sender';

@Injectable()
export class DeliveryService {
  send = sendWebhook; // se reemplaza en las pruebas

  constructor(
    private readonly prisma: PrismaService,
    private readonly aggregation: AggregationService,
    private readonly signing: SigningService,
  ) {}

  async deliver(clientId: string) {
    const destinations = await this.prisma.webhookDestination.findMany({
      where: { clientId, active: true },
      select: { id: true, url: true },
    });
    if (destinations.length === 0) {
      throw new NotFoundException('No hay destinos registrados');
    }
    let report;
    try {
      report = await this.aggregation.btcUsd();
    } catch (e) {
      if (e instanceof InsufficientSourcesError) {
        throw new ServiceUnavailableException(e.message);
      }
      throw e;
    }
    const body = JSON.stringify(this.signing.sign(report));

    return Promise.all(
      destinations.map(async ({ id, url }) => {
        try {
          const result = await this.send(url, body, {
            idempotencyKey: `${id}:${report.generatedAt}`,
          });
          return { id, ...result };
        } catch {
          return { id, delivered: false, error: 'No se pudo entregar' };
        }
      }),
    );
  }
}
