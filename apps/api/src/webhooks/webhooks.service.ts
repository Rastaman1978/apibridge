import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UnsafeUrlError, validateWebhookUrl } from '../security/url-guard';

const MAX_DESTINATIONS = 5;
const fields = { id: true, url: true, active: true, createdAt: true };

@Injectable()
export class WebhooksService {
  constructor(private readonly prisma: PrismaService) {}

  async register(clientId: string, url: unknown) {
    if (typeof url !== 'string' || url.length > 2048) {
      throw new BadRequestException('Falta una url válida');
    }
    let safeUrl: string;
    try {
      safeUrl = (await validateWebhookUrl(url)).url.href;
    } catch (e) {
      if (e instanceof UnsafeUrlError) throw new BadRequestException(e.message);
      throw e;
    }
    // Límite no atómico: peticiones simultáneas podrían superarlo por poco.
    const total = await this.prisma.webhookDestination.count({
      where: { clientId },
    });
    if (total >= MAX_DESTINATIONS) {
      throw new BadRequestException('Límite de destinos alcanzado');
    }
    try {
      return await this.prisma.webhookDestination.create({
        data: { clientId, url: safeUrl },
        select: fields,
      });
    } catch (e) {
      if ((e as { code?: string }).code === 'P2002') {
        throw new ConflictException('Ese destino ya está registrado');
      }
      throw e;
    }
  }

  list(clientId: string) {
    return this.prisma.webhookDestination.findMany({
      where: { clientId },
      select: fields,
    });
  }

  async remove(clientId: string, id: string) {
    const { count } = await this.prisma.webhookDestination.deleteMany({
      where: { id, clientId },
    });
    if (count === 0) throw new NotFoundException('Destino no encontrado');
  }
}
