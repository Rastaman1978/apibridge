import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { WebhooksService } from './webhooks.service';

function setup(total = 0, deleted = 1) {
  const db = {
    count: jest.fn().mockResolvedValue(total),
    create: jest.fn().mockResolvedValue({ id: 'w1' }),
    deleteMany: jest.fn().mockResolvedValue({ count: deleted }),
  };
  const service = new WebhooksService({
    webhookDestination: db,
  } as unknown as PrismaService);
  return { service, db };
}

describe('WebhooksService', () => {
  it('registra una URL segura para su cliente', async () => {
    const { service, db } = setup();
    await service.register('c1', 'https://8.8.8.8/hook');
    expect(db.create.mock.calls[0][0].data).toEqual({
      clientId: 'c1',
      url: 'https://8.8.8.8/hook',
    });
  });

  it('rechaza una URL interna sin guardarla', async () => {
    const { service, db } = setup();
    await expect(
      service.register('c1', 'https://127.0.0.1/hook'),
    ).rejects.toThrow(BadRequestException);
    expect(db.create).not.toHaveBeenCalled();
  });

  it('rechaza una petición sin url', async () => {
    const { service } = setup();
    await expect(service.register('c1', undefined)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('respeta el límite de destinos', async () => {
    const { service, db } = setup(5);
    await expect(
      service.register('c1', 'https://8.8.8.8/hook'),
    ).rejects.toThrow(BadRequestException);
    expect(db.create).not.toHaveBeenCalled();
  });

  it('no deja borrar un destino de otro cliente', async () => {
    const { service, db } = setup(0, 0);
    await expect(service.remove('c2', 'w1')).rejects.toThrow(NotFoundException);
    expect(db.deleteMany).toHaveBeenCalledWith({
      where: { id: 'w1', clientId: 'c2' },
    });
  });
});
