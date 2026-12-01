import { NotFoundException } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { mockDeep, type DeepMockProxy } from 'vitest-mock-extended';
import type { PrismaService } from '../prisma/prisma.service.js';
import { ProductsService } from './products.service.js';

describe('ProductsService', () => {
  let prisma: DeepMockProxy<PrismaClient>;
  let service: ProductsService;

  beforeEach(() => {
    prisma = mockDeep<PrismaClient>();
    service = new ProductsService(prisma as unknown as PrismaService);
  });

  it('paginates with skip/take, excludes soft-deleted, caps limit at 100, and applies contains search', async () => {
    prisma.product.findMany.mockResolvedValue([
      {
        id: 2,
        name: 'Haircut',
        description: 'Classic cut',
        price: new Prisma.Decimal('80.5'),
        deletedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);
    prisma.product.count.mockResolvedValue(205);

    const result = await service.findAll({
      page: 2,
      limit: 500,
      search: ' hair ',
    });

    expect(prisma.product.findMany.mock.calls[0]?.[0]).toEqual({
      where: {
        deletedAt: null,
        OR: [
          { name: { contains: 'hair' } },
          { description: { contains: 'hair' } },
        ],
      },
      skip: 100,
      take: 100,
      orderBy: { id: 'desc' },
    });
    expect(result).toEqual({
      data: [
        {
          id: 2,
          name: 'Haircut',
          description: 'Classic cut',
          price: '80.50',
          deletedAt: null,
        },
      ],
      meta: {
        page: 2,
        limit: 100,
        total: 205,
        totalPages: 3,
      },
    });
  });

  it('creates and updates products with Decimal persistence and EGP formatting', async () => {
    prisma.product.create.mockResolvedValue({
      id: 1,
      name: 'Beard Trim',
      description: null,
      price: new Prisma.Decimal('45.00'),
      deletedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const created = await service.create({
      name: 'Beard Trim',
      description: '   ',
      price: '45',
    });

    expect(created).toEqual({
      id: 1,
      name: 'Beard Trim',
      description: null,
      price: '45.00',
      deletedAt: null,
    });
    expect(prisma.product.create.mock.calls[0]?.[0]?.data.price).toEqual(
      new Prisma.Decimal('45.00'),
    );

    prisma.product.findFirst.mockResolvedValueOnce({
      id: 1,
      name: 'Beard Trim',
      description: null,
      price: new Prisma.Decimal('45.00'),
      deletedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    prisma.product.update.mockResolvedValueOnce({
      id: 1,
      name: 'Beard Trim VIP',
      description: 'Hot towel',
      price: new Prisma.Decimal('60.00'),
      deletedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const updated = await service.update(1, {
      name: 'Beard Trim VIP',
      description: 'Hot towel',
      price: '60',
    });
    expect(updated.price).toBe('60.00');
  });

  it('soft-deletes a product and throws NotFoundException for missing/deleted products', async () => {
    prisma.product.findFirst.mockResolvedValueOnce(null);
    await expect(service.findOne(99)).rejects.toThrow(NotFoundException);

    prisma.product.findFirst.mockResolvedValueOnce({
      id: 1,
      name: 'Beard Trim',
      description: null,
      price: new Prisma.Decimal('45.00'),
      deletedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    prisma.product.update.mockResolvedValueOnce({} as never);

    await expect(service.remove(1)).resolves.toEqual({ ok: true });
    expect(
      prisma.product.update.mock.calls[0]?.[0]?.data.deletedAt,
    ).toBeInstanceOf(Date);
  });
});
