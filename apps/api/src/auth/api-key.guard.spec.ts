import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { ApiKeyGuard } from './api-key.guard';
import { generateApiKey } from './domain/api-key';

const { key, hash } = generateApiKey();

function setup(client: object | null, header?: string) {
  const findUnique = jest.fn().mockResolvedValue(client);
  const guard = new ApiKeyGuard({
    apiClient: { findUnique },
  } as unknown as PrismaService);
  const request: Record<string, unknown> = {
    headers: header ? { 'x-api-key': header } : {},
  };
  const context = {
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
  return { guard, context, request, findUnique };
}

describe('ApiKeyGuard', () => {
  it('deja pasar una clave válida y busca por su hash', async () => {
    const t = setup({ id: '1', name: 'demo', active: true }, key);
    await expect(t.guard.canActivate(t.context)).resolves.toBe(true);
    expect(t.findUnique).toHaveBeenCalledWith({ where: { keyHash: hash } });
    expect(t.request.apiClient).toEqual({ id: '1', name: 'demo' });
  });

  it('rechaza sin clave y no consulta la base de datos', async () => {
    const t = setup(null);
    await expect(t.guard.canActivate(t.context)).rejects.toThrow(
      UnauthorizedException,
    );
    expect(t.findUnique).not.toHaveBeenCalled();
  });

  it('rechaza una clave desconocida', async () => {
    const t = setup(null, key);
    await expect(t.guard.canActivate(t.context)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('rechaza un cliente desactivado', async () => {
    const t = setup({ id: '1', name: 'demo', active: false }, key);
    await expect(t.guard.canActivate(t.context)).rejects.toThrow(
      UnauthorizedException,
    );
  });
});
