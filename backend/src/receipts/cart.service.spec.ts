import { BadRequestException } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { mockDeep, type DeepMockProxy } from 'vitest-mock-extended';
import type { PrismaService } from '../prisma/prisma.service.js';
import { CartService } from './cart.service.js';
import type { ReceiptsService } from './receipts.service.js';

describe('CartService', () => {
  let prisma: DeepMockProxy<PrismaClient>;
  let receiptsService: { create: ReturnType<typeof vi.fn> };
  let service: CartService;

  beforeEach(() => {
    prisma = mockDeep<PrismaClient>();
    receiptsService = {
      create: vi.fn(),
    };
    service = new CartService(
      prisma as unknown as PrismaService,
      receiptsService as unknown as ReceiptsService,
    );
  });

  it('adds, updates discount/payment, removes, and clears cart items', async () => {
    const now = new Date();
    const p1 = {
      id: 1,
      name: 'Haircut',
      description: null,
      price: new Prisma.Decimal('80.00'),
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    const p2 = {
      id: 2,
      name: 'Beard Trim',
      description: null,
      price: new Prisma.Decimal('40.00'),
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    prisma.product.findFirst.mockResolvedValueOnce(p1);
    prisma.product.findMany.mockResolvedValueOnce([p1]);
    const afterAdd1 = await service.addItem(1, { productId: 1, qty: 1 });
    expect(afterAdd1.subtotal).toBe('80.00');
    expect(afterAdd1.total).toBe('80.00');

    prisma.product.findFirst.mockResolvedValueOnce(p2);
    prisma.product.findMany.mockResolvedValueOnce([p1, p2]);
    const afterAdd2 = await service.addItem(1, { productId: 2 });
    expect(afterAdd2.subtotal).toBe('120.00');

    prisma.product.findMany.mockResolvedValue([p1, p2]);
    const afterPay = await service.updateCart(1, {
      discount: '20',
      paymentMethod: 'cash',
      amountReceived: '150',
      customerName: 'Karim',
    });
    expect(afterPay.discount).toBe('20.00');
    expect(afterPay.total).toBe('100.00');
    expect(afterPay.changeGiven).toBe('50.00');
    expect(afterPay.customerName).toBe('Karim');

    // Rejects discount > subtotal
    await expect(
      service.updateCart(1, { discount: '200' }),
    ).rejects.toThrow(BadRequestException);

    // Removes item
    prisma.product.findMany.mockResolvedValueOnce([p1]);
    const afterRemove = await service.removeItem(1, 2);
    expect(afterRemove.items).toHaveLength(1);
    expect(afterRemove.subtotal).toBe('80.00');

    // Clears cart & rotates idempotency key
    const cleared = service.clear(1);
    expect(cleared.items).toHaveLength(0);
    expect(cleared.subtotal).toBe('0.00');
    expect(cleared.idempotencyKey).not.toBe(afterAdd1.idempotencyKey);
  });

  it('rejects duplicate products, qty !== 1, and checks out via ReceiptsService', async () => {
    const now = new Date();
    const p1 = {
      id: 1,
      name: 'Haircut',
      description: null,
      price: new Prisma.Decimal('80.00'),
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    await expect(
      service.addItem(2, { productId: 1, qty: 2 }),
    ).rejects.toThrow(BadRequestException);

    prisma.product.findFirst.mockResolvedValueOnce(p1);
    prisma.product.findMany.mockResolvedValue([p1]);
    const cart = await service.addItem(2, { productId: 1, qty: 1 });

    await expect(
      service.addItem(2, { productId: 1, qty: 1 }),
    ).rejects.toThrow(BadRequestException);

    await service.updateCart(2, { paymentMethod: 'card', customerName: 'Ali' });
    receiptsService.create.mockResolvedValue({ id: 10, receiptNo: 1001 });

    const receipt = await service.checkout(2);
    expect(receipt).toEqual({ id: 10, receiptNo: 1001 });
    expect(receiptsService.create).toHaveBeenCalledWith(
      {
        items: [{ productId: 1, qty: 1 }],
        discount: '0.00',
        paymentMethod: 'card',
        amountReceived: '0.00',
        customerName: 'Ali',
      },
      cart.idempotencyKey,
      2,
    );

    const afterCheckout = await service.getCart(2);
    expect(afterCheckout.items).toHaveLength(0);
  });

  it('updates cart products via updateCart and validates product availability', async () => {
    const now = new Date();
    const p1 = {
      id: 1,
      name: 'Haircut',
      description: null,
      price: new Prisma.Decimal('80.00'),
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    const p2 = {
      id: 2,
      name: 'Beard Trim',
      description: null,
      price: new Prisma.Decimal('40.00'),
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    prisma.product.findMany.mockResolvedValueOnce([p1, p2]);
    const updated = await service.updateCart(3, {
      items: [
        { productId: 1, qty: 1 },
        { productId: 2, qty: 1 },
      ],
      discount: '10.00',
      paymentMethod: 'cash',
      amountReceived: '150.00',
    });

    expect(updated.items.map((i) => i.productId)).toEqual([1, 2]);
    expect(updated.subtotal).toBe('120.00');
    expect(updated.total).toBe('110.00');
    expect(updated.changeGiven).toBe('40.00');

    prisma.product.findMany.mockResolvedValueOnce([p1]);
    await expect(
      service.updateCart(3, {
        items: [
          { productId: 1, qty: 1 },
          { productId: 99, qty: 1 },
        ],
      }),
    ).rejects.toThrow(BadRequestException);

    const emptied = await service.updateCart(3, { items: [] });
    expect(emptied.items).toHaveLength(0);
    expect(emptied.discount).toBe('0.00');
    expect(emptied.amountReceived).toBeNull();
  });
});
