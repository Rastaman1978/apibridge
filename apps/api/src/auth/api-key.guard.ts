import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { IncomingMessage } from 'node:http';
import { PrismaService } from '../prisma/prisma.service';
import { hashApiKey, isWellFormedApiKey } from './domain/api-key';

export type AuthenticatedRequest = IncomingMessage & {
  apiClient?: { id: string; name: string };
};

@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const key = request.headers['x-api-key'];
    if (!isWellFormedApiKey(key)) {
      throw new UnauthorizedException('API key inválida');
    }
    const client = await this.prisma.apiClient.findUnique({
      where: { keyHash: hashApiKey(key) },
    });
    if (!client || !client.active) {
      throw new UnauthorizedException('API key inválida');
    }
    request.apiClient = { id: client.id, name: client.name };
    return true;
  }
}
