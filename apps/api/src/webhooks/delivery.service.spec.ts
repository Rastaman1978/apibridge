import { NotFoundException } from '@nestjs/common';
import type { AggregationService } from '../aggregation/aggregation.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { SigningService } from '../signing/signing.service';
import { DeliveryService } from './delivery.service';

function setup(destinations: { id: string; url: string }[]) {
  const findMany = jest.fn().mockResolvedValue(destinations);
  const btcUsd = jest.fn().mockResolvedValue({ value: 1, generatedAt: 't1' });
  const service = new DeliveryService(
    { webhookDestination: { findMany } } as unknown as PrismaService,
    { btcUsd } as unknown as AggregationService,
    { sign: (payload: unknown) => ({ payload }) } as unknown as SigningService,
  );
  service.send = jest.fn().mockResolvedValue({ status: 200, delivered: true });
  return { service, findMany, btcUsd };
}

const one = [{ id: 'w1', url: 'https://example.com/hook' }];

describe('DeliveryService', () => {
  it('envía solo a los destinos activos del cliente', async () => {
    const { service, findMany } = setup(one);
    await expect(service.deliver('c1')).resolves.toEqual([
      { id: 'w1', status: 200, delivered: true },
    ]);
    expect(findMany.mock.calls[0][0].where).toEqual({
      clientId: 'c1',
      active: true,
    });
    expect(service.send).toHaveBeenCalledWith(
      'https://example.com/hook',
      '{"payload":{"value":1,"generatedAt":"t1"}}',
      { idempotencyKey: 'w1:t1' },
    );
  });

  it('sin destinos no consulta las fuentes', async () => {
    const { service, btcUsd } = setup([]);
    await expect(service.deliver('c1')).rejects.toThrow(NotFoundException);
    expect(btcUsd).not.toHaveBeenCalled();
  });

  it('un destino que falla no afecta a los demás', async () => {
    const { service } = setup([...one, { id: 'w2', url: 'https://x.test' }]);
    service.send = jest
      .fn()
      .mockRejectedValueOnce(new Error('caído'))
      .mockResolvedValueOnce({ status: 200, delivered: true });
    const result = await service.deliver('c1');
    expect(result.map((r) => r.delivered)).toEqual([false, true]);
  });
});
