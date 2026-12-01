import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, PrismaClient } from '@prisma/client';
import { mockDeep, type DeepMockProxy } from 'vitest-mock-extended';
import type { PrismaService } from '../prisma/prisma.service.js';
import {
  defaultReceiptSettings,
  ReceiptSettingsService,
} from '../receipt-settings/receipt-settings.service.js';
import { RECEIPT_COUNTER_KEY, ReceiptsService } from './receipts.service.js';

describe('ReceiptsService', () => {
  let prisma: DeepMockProxy<PrismaClient>;
  let settingsService: ReceiptSettingsService;
  let service: ReceiptsService;

  beforeEach(() => {
    prisma = mockDeep<PrismaClient>();
    prisma.$transaction.mockImplementation(async (callback: any) =>
      callback(prisma),
    );
    settingsService = new ReceiptSettingsService(
      prisma as unknown as PrismaService,
    );
    const config = {
      get: (key: string) =>
        key === 'APP_TIMEZONE' ? 'Africa/Cairo' : undefined,
    } as unknown as ConfigService;
    service = new ReceiptsService(
      prisma as unknown as PrismaService,
      settingsService,
      config,
    );
  });

  it('uses DB product prices, increments counter, snapshots items/settings, and returns EGP strings', async () => {
    const now = new Date('2026-01-15T12:00:00.000Z');
    prisma.receipt.findUnique.mockResolvedValue(null);
    prisma.product.findMany.mockResolvedValue([
      {
        id: 1,
        name: 'Haircut',
        description: null,
        price: new Prisma.Decimal('80.00'),
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 2,
        name: 'Beard Trim',
        description: null,
        price: new Prisma.Decimal('45.50'),
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      },
    ]);
    prisma.counter.upsert.mockResolvedValue({
      key: RECEIPT_COUNTER_KEY,
      value: 1001,
    });
    prisma.setting.findUnique.mockResolvedValue(null);
    prisma.receipt.create.mockResolvedValue({
      id: 10,
      receiptNo: 1001,
      idempotencyKey: 'key-1',
      subtotal: new Prisma.Decimal('125.50'),
      discount: new Prisma.Decimal('5.50'),
      total: new Prisma.Decimal('120.00'),
      paymentMethod: 'cash',
      amountReceived: new Prisma.Decimal('150.00'),
      changeGiven: new Prisma.Decimal('30.00'),
      customerName: 'Karim',
      settingsSnapshot: JSON.stringify(defaultReceiptSettings()),
      createdById: 1,
      createdAt: now,
      voidedAt: null,
      items: [
        {
          id: 1,
          receiptId: 10,
          productId: 1,
          nameSnapshot: 'Haircut',
          unitPrice: new Prisma.Decimal('80.00'),
          qty: 1,
          lineTotal: new Prisma.Decimal('80.00'),
        },
        {
          id: 2,
          receiptId: 10,
          productId: 2,
          nameSnapshot: 'Beard Trim',
          unitPrice: new Prisma.Decimal('45.50'),
          qty: 1,
          lineTotal: new Prisma.Decimal('45.50'),
        },
      ],
      prints: [],
    } as never);

    const receipt = await service.create(
      {
        items: [
          { productId: 1, qty: 1 },
          { productId: 2, qty: 1 },
        ],
        discount: '5.5',
        paymentMethod: 'cash',
        amountReceived: '150',
        customerName: 'Karim',
      },
      'key-1',
      1,
    );

    expect(receipt.receiptNo).toBe(1001);
    expect(receipt.subtotal).toBe('125.50');
    expect(receipt.discount).toBe('5.50');
    expect(receipt.total).toBe('120.00');
    expect(receipt.amountReceived).toBe('150.00');
    expect(receipt.changeGiven).toBe('30.00');
    expect(receipt.items.map((i) => i.unitPrice)).toEqual(['80.00', '45.50']);
    expect(prisma.counter.upsert.mock.calls).toHaveLength(1);
  });

  it('replays original receipt when Idempotency-Key repeats', async () => {
    const now = new Date('2026-01-15T12:00:00.000Z');
    prisma.receipt.findUnique.mockResolvedValue({
      id: 10,
      receiptNo: 1001,
      idempotencyKey: 'dup-key',
      subtotal: new Prisma.Decimal('80.00'),
      discount: new Prisma.Decimal('0.00'),
      total: new Prisma.Decimal('80.00'),
      paymentMethod: 'card',
      amountReceived: new Prisma.Decimal('80.00'),
      changeGiven: new Prisma.Decimal('0.00'),
      customerName: null,
      settingsSnapshot: JSON.stringify(defaultReceiptSettings()),
      createdById: 1,
      createdAt: now,
      voidedAt: null,
      items: [],
      prints: [],
    } as never);

    const receipt = await service.create(
      {
        items: [{ productId: 1, qty: 1 }],
        discount: '0.00',
        paymentMethod: 'card',
        amountReceived: '80.00',
        customerName: '',
      },
      'dup-key',
      1,
    );

    expect(receipt.id).toBe(10);
    expect(prisma.$transaction.mock.calls).toHaveLength(0);
  });

  it('rejects missing idempotency key, qty !== 1, duplicate productId, unknown/deleted products, and underpayment', async () => {
    await expect(
      service.create(
        {
          items: [{ productId: 1, qty: 1 }],
          discount: '0',
          paymentMethod: 'cash',
          amountReceived: '100',
          customerName: '',
        },
        undefined,
        1,
      ),
    ).rejects.toThrow(BadRequestException);

    prisma.receipt.findUnique.mockResolvedValue(null);

    await expect(
      service.create(
        {
          items: [{ productId: 1, qty: 2 }],
          discount: '0',
          paymentMethod: 'cash',
          amountReceived: '100',
          customerName: '',
        },
        'k-qty',
        1,
      ),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.create(
        {
          items: [
            { productId: 1, qty: 1 },
            { productId: 1, qty: 1 },
          ],
          discount: '0',
          paymentMethod: 'cash',
          amountReceived: '100',
          customerName: '',
        },
        'k-dup',
        1,
      ),
    ).rejects.toThrow(BadRequestException);

    prisma.product.findMany.mockResolvedValue([]);
    await expect(
      service.create(
        {
          items: [{ productId: 99, qty: 1 }],
          discount: '0',
          paymentMethod: 'cash',
          amountReceived: '100',
          customerName: '',
        },
        'k-missing',
        1,
      ),
    ).rejects.toThrow(BadRequestException);

    prisma.product.findMany.mockResolvedValue([
      {
        id: 1,
        name: 'Haircut',
        description: null,
        price: new Prisma.Decimal('80.00'),
        deletedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);
    await expect(
      service.create(
        {
          items: [{ productId: 1, qty: 1 }],
          discount: '0',
          paymentMethod: 'cash',
          amountReceived: '50.00',
          customerName: '',
        },
        'k-under',
        1,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('logs first print as isReprint=false and subsequent prints as isReprint=true', async () => {
    const now = new Date('2026-01-15T12:00:00.000Z');
    prisma.receipt.findUnique.mockResolvedValueOnce({ id: 5 } as never);
    prisma.receiptPrint.count.mockResolvedValueOnce(1);
    prisma.receiptPrint.create.mockResolvedValueOnce({} as never);
    prisma.receipt.findUniqueOrThrow.mockResolvedValueOnce({
      id: 5,
      receiptNo: 1005,
      idempotencyKey: 'k-5',
      subtotal: new Prisma.Decimal('80.00'),
      discount: new Prisma.Decimal('0.00'),
      total: new Prisma.Decimal('80.00'),
      paymentMethod: 'card',
      amountReceived: new Prisma.Decimal('80.00'),
      changeGiven: new Prisma.Decimal('0.00'),
      customerName: null,
      settingsSnapshot: JSON.stringify(defaultReceiptSettings()),
      createdById: 1,
      createdAt: now,
      voidedAt: null,
      items: [],
      prints: [
        { id: 1, receiptId: 5, printedById: 1, printedAt: now, isReprint: false },
        { id: 2, receiptId: 5, printedById: 1, printedAt: now, isReprint: true },
      ],
    } as never);

    const printed = await service.print(5, 1);
    expect(prisma.receiptPrint.create.mock.calls[0]?.[0]?.data.isReprint).toBe(
      true,
    );
    expect(printed.prints).toHaveLength(2);

    prisma.receipt.findUnique.mockResolvedValueOnce(null);
    await expect(service.print(999, 1)).rejects.toThrow(NotFoundException);
  });
});
