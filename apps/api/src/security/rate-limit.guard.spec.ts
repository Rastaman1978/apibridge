import { ExecutionContext, HttpException } from '@nestjs/common';
import { RateLimitGuard } from './rate-limit.guard';

const from = (ip: string) =>
  ({
    switchToHttp: () => ({
      getRequest: () => ({ socket: { remoteAddress: ip } }),
    }),
  }) as unknown as ExecutionContext;

describe('RateLimitGuard', () => {
  it('bloquea al superar el límite', () => {
    const guard = new RateLimitGuard(2, 1000, () => 0);
    expect(guard.canActivate(from('a'))).toBe(true);
    expect(guard.canActivate(from('a'))).toBe(true);
    expect(() => guard.canActivate(from('a'))).toThrow(HttpException);
  });

  it('cuenta cada IP por separado', () => {
    const guard = new RateLimitGuard(1, 1000, () => 0);
    guard.canActivate(from('a'));
    expect(guard.canActivate(from('b'))).toBe(true);
  });

  it('se reinicia al terminar la ventana', () => {
    let t = 0;
    const guard = new RateLimitGuard(1, 1000, () => t);
    guard.canActivate(from('a'));
    t = 1000;
    expect(guard.canActivate(from('a'))).toBe(true);
  });
});
