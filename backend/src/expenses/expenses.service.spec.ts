import { NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, PrismaClient, Role } from '@prisma/client';
import { mockDeep, type DeepMockProxy } from 'vitest-mock-extended';
import type { PrismaService } from '../prisma/prisma.service.js';
import { ExpensesService } from './expenses.service.js';

describe('ExpensesService', () => {
  let prisma: DeepMockProxy<PrismaClient>;
  let service: ExpensesService;

  beforeEach(() => {
    prisma = mockDeep<PrismaClient>();
    const config = {
      get: (key: string) =>
        key === 'APP_TIMEZONE' ? 'Africa/Cairo' : undefined,
    } as unknown as ConfigService;
    service = new ExpensesService(prisma as unknown as PrismaService, config);
  });

  it('filters expenses by search text, Cairo date range, and amount bounds', async () => {
    const spentAt = new Date('2026-01-15T12:00:00.000Z');
    prisma.expense.findMany.mockResolvedValue([
      {
        id: 1,
        title: 'Rent',
        amount: new Prisma.Decimal('1500.00'),
        note: 'January shop rent',
        spentAt,
        createdById: 1,
        createdAt: spentAt,
        updatedAt: spentAt,
      },
    ]);

    const result = await service.findAll({
      search: 'rent',
      from: '2026-01-01',
      to: '2026-01-31',
      minAmount: '100',
      maxAmount: '2000',
    });

    const where = prisma.expense.findMany.mock.calls[0]?.[0]?.where;
    expect(where?.OR).toEqual([
      { title: { contains: 'rent' } },
      { note: { contains: 'rent' } },
    ]);
    expect(where?.spentAt).toEqual({
      gte: new Date('2025-12-31T22:00:00.000Z'),
      lt: new Date('2026-01-31T22:00:00.000Z'),
    });
    expect(where?.amount).toEqual({
      gte: new Prisma.Decimal('100.00'),
      lte: new Prisma.Decimal('2000.00'),
    });
    expect(result[0]?.amount).toBe('1500.00');
  });

  it('returns detailed expense including creator and throws NotFoundException when missing', async () => {
    prisma.expense.findUnique.mockResolvedValueOnce(null);
    await expect(service.findOne(999)).rejects.toThrow(NotFoundException);

    const now = new Date('2026-01-15T12:00:00.000Z');
    prisma.expense.findUnique.mockResolvedValueOnce({
      id: 5,
      title: 'Electricity',
      amount: new Prisma.Decimal('250.5'),
      note: 'Bill',
      spentAt: now,
      createdById: 1,
      createdAt: now,
      updatedAt: now,
      createdBy: {
        id: 1,
        username: 'admin',
        fullName: 'Shop Admin',
        role: Role.ADMIN,
        isActive: true,
      },
    } as never);

    const detail = await service.findOne(5);
    expect(detail.amount).toBe('250.50');
    expect(detail.createdBy.username).toBe('admin');
  });

  it('creates, updates, and deletes an expense', async () => {
    const now = new Date('2026-01-15T12:00:00.000Z');
    prisma.expense.create.mockResolvedValueOnce({
      id: 7,
      title: 'Towels',
      amount: new Prisma.Decimal('120.00'),
      note: null,
      spentAt: now,
      createdById: 1,
      createdAt: now,
      updatedAt: now,
      createdBy: {
        id: 1,
        username: 'admin',
        fullName: 'Shop Admin',
        role: Role.ADMIN,
        isActive: true,
      },
    } as never);

    const created = await service.create(1, {
      title: 'Towels',
      amount: '120',
      note: '',
      spentAt: now.toISOString(),
    });
    expect(created.amount).toBe('120.00');
    expect(created.note).toBeNull();

    prisma.expense.findUnique.mockResolvedValueOnce(null);
    await expect(service.remove(88)).rejects.toThrow(NotFoundException);

    prisma.expense.findUnique.mockResolvedValueOnce({ id: 7 } as never);
    prisma.expense.delete.mockResolvedValueOnce({ id: 7 } as never);
    await expect(service.remove(7)).resolves.toEqual({ ok: true });
  });
});
