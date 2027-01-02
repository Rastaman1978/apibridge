import {
  CanActivate,
  ExecutionContext,
  HttpException,
  Injectable,
} from '@nestjs/common';
import type { IncomingMessage } from 'node:http';

// Ventana fija en memoria: sirve para una sola instancia.
@Injectable()
export class RateLimitGuard implements CanActivate {
  private hits = new Map<string, number>();
  private windowEnd = 0;

  constructor(
    private readonly limit = 60,
    private readonly windowMs = 60_000,
    private readonly now: () => number = Date.now,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<IncomingMessage>();
    const ip = req.socket.remoteAddress ?? 'desconocida';
    if (this.now() >= this.windowEnd) {
      this.hits.clear();
      this.windowEnd = this.now() + this.windowMs;
    }
    const count = (this.hits.get(ip) ?? 0) + 1;
    this.hits.set(ip, count);
    if (count > this.limit) {
      throw new HttpException('Demasiadas peticiones', 429);
    }
    return true;
  }
}
