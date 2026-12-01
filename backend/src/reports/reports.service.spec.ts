import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, PrismaClient } from '@prisma/client';
import { vi } from 'vitest';
import { mockDeep, type DeepMockProxy } from 'vitest-mock-extended';
import type { PrismaService } from '../prisma/prisma.service.js';
import { ReportsService } from './reports.service.js';

describe('ReportsService', () => {
  let prisma: DeepMockProxy<PrismaClient>;
  let service: ReportsService;

  beforeEach(() => {
    prisma = mockDeep<PrismaClient>();
    const config = {
      get: (key: string) =>
        key === 'APP_TIMEZONE' ? 'Africa/Cairo' : undefined,
    } as unknown as ConfigService;
    service = new ReportsService(prisma as unknown as PrismaService, config);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('computes today sales, expenses, and net as EGP strings while excluding voided receipts', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-15T22:30:00.000Z')); // 2026-01-16 00:30 Cairo

    prisma.receipt.findMany.mockResolvedValue([
      { total: new Prisma.Decimal('0.10') },
      { total: new Prisma.Decimal('0.20') },
      { total: new Prisma.Decimal('100.00') },
    ] as never);
    prisma.expense.findMany.mockResolvedValue([
      { amount: new Prisma.Decimal('30.30') },
    ] as never);

    const report = await service.today();

    expect(report).toEqual({
      totalSales: '100.30',
      totalExpenses: '30.30',
      net: '70.00',
      from: '2026-01-16',
      to: '2026-01-16',
    });

    expect(prisma.receipt.findMany.mock.calls[0]?.[0]).toEqual({
      where: {
        voidedAt: null,
        createdAt: {
          gte: new Date('2026-01-15T22:00:00.000Z'),
          lt: new Date('2026-01-16T22:00:00.000Z'),
        },
      },
      select: { total: true },
    });
  });

  it('allows negative net when expenses exceed sales', async () => {
    prisma.receipt.findMany.mockResolvedValue([
      { total: new Prisma.Decimal('50.00') },
    ] as never);
    prisma.expense.findMany.mockResolvedValue([
      { amount: new Prisma.Decimal('120.75') },
    ] as never);

    const report = await service.income({
      from: '2026-01-10',
      to: '2026-01-12',
    });

    expect(report).toEqual({
      totalSales: '50.00',
      totalExpenses: '120.75',
      net: '-70.75',
      from: '2026-01-10',
      to: '2026-01-12',
    });
  });

  it('rejects impossible calendar dates like 2026-02-30', async () => {
    await expect(
      service.income({ from: '2026-02-30', to: '2026-02-30' }),
    ).rejects.toThrow(BadRequestException);
  });
});
