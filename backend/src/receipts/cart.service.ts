import { BadRequestException, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  calculateChange,
  calculateTotals,
  decimalToEgp,
  lineTotal,
  normalizeEgp,
} from '../common/money.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AddCartItemDto, UpdateCartDto } from './dto/receipt.dto.js';
import { ReceiptsService, type ReceiptResponse } from './receipts.service.js';

interface CartDraft {
  productIds: number[];
  discount: string;
  paymentMethod: 'cash' | 'card';
  amountReceived: string | null;
  customerName: string;
  idempotencyKey: string;
}

export interface CartItemResponse {
  productId: number;
  name: string;
  unitPrice: string;
  qty: 1;
  lineTotal: string;
}

export interface CartResponse {
  items: CartItemResponse[];
  subtotal: string;
  discount: string;
  total: string;
  paymentMethod: 'cash' | 'card';
  amountReceived: string | null;
  changeGiven: string | null;
  customerName: string | null;
  idempotencyKey: string;
}

function createEmptyDraft(): CartDraft {
  return {
    productIds: [],
    discount: '0.00',
    paymentMethod: 'cash',
    amountReceived: null,
    customerName: '',
    idempotencyKey: randomUUID(),
  };
}

@Injectable()
export class CartService {
  private readonly carts = new Map<number, CartDraft>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly receiptsService: ReceiptsService,
  ) {}

  async getCart(cashierId: number): Promise<CartResponse> {
    const draft = this.getOrCreateDraft(cashierId);
    return this.buildCartResponse(draft);
  }

  async addItem(
    cashierId: number,
    dto: AddCartItemDto,
  ): Promise<CartResponse> {
    const qty = dto.qty ?? 1;
    if (qty !== 1) {
      throw new BadRequestException('الكمية يجب أن تكون 1 لكل خدمة');
    }

    const draft = this.getOrCreateDraft(cashierId);
    if (draft.productIds.includes(dto.productId)) {
      throw new BadRequestException('لا يمكن تكرار نفس الخدمة في نفس الفاتورة');
    }

    const product = await this.prisma.product.findFirst({
      where: { id: dto.productId, deletedAt: null },
      select: { id: true },
    });
    if (!product) {
      throw new BadRequestException('إحدى الخدمات المختارة لم تعد متاحة');
    }

    draft.productIds.push(product.id);
    return this.buildCartResponse(draft);
  }

  async removeItem(
    cashierId: number,
    productId: number,
  ): Promise<CartResponse> {
    const draft = this.getOrCreateDraft(cashierId);
    draft.productIds = draft.productIds.filter((id) => id !== productId);
    if (draft.productIds.length === 0) {
      draft.discount = '0.00';
      draft.amountReceived = null;
    }
    return this.buildCartResponse(draft);
  }

  clear(cashierId: number): CartResponse {
    const fresh = createEmptyDraft();
    this.carts.set(cashierId, fresh);
    return {
      items: [],
      subtotal: '0.00',
      discount: '0.00',
      total: '0.00',
      paymentMethod: fresh.paymentMethod,
      amountReceived: null,
      changeGiven: null,
      customerName: null,
      idempotencyKey: fresh.idempotencyKey,
    };
  }

  async updateCart(
    cashierId: number,
    dto: UpdateCartDto,
  ): Promise<CartResponse> {
    const draft = this.getOrCreateDraft(cashierId);

    let nextProductIds = draft.productIds;
    let preloadedItems: CartItemResponse[] | undefined;
    if (dto.items !== undefined) {
      const seenProductIds = new Set<number>();
      for (const item of dto.items) {
        if ((item.qty ?? 1) !== 1) {
          throw new BadRequestException('الكمية يجب أن تكون 1 لكل خدمة');
        }
        if (seenProductIds.has(item.productId)) {
          throw new BadRequestException(
            'لا يمكن تكرار نفس الخدمة في نفس الفاتورة',
          );
        }
        seenProductIds.add(item.productId);
      }

      const candidateIds = dto.items.map((item) => item.productId);
      if (candidateIds.length > 0) {
        preloadedItems = await this.loadCartItemsByIds(candidateIds);
        if (preloadedItems.length !== candidateIds.length) {
          throw new BadRequestException('إحدى الخدمات المختارة لم تعد متاحة');
        }
      } else {
        preloadedItems = [];
      }
      nextProductIds = candidateIds;
    }

    const nextDiscount =
      dto.discount !== undefined ? normalizeEgp(dto.discount) : draft.discount;
    const nextPaymentMethod = dto.paymentMethod ?? draft.paymentMethod;
    const nextCustomerName =
      dto.customerName !== undefined
        ? (dto.customerName ?? '').trim()
        : draft.customerName;

    let nextAmountReceived = draft.amountReceived;
    if (dto.amountReceived !== undefined) {
      nextAmountReceived =
        dto.amountReceived === null || dto.amountReceived.trim() === ''
          ? null
          : normalizeEgp(dto.amountReceived);
    }
    if (nextPaymentMethod === 'card' || nextProductIds.length === 0) {
      nextAmountReceived = null;
    }

    if (nextProductIds.length > 0 && dto.discount !== undefined) {
      preloadedItems ??= await this.loadCartItemsByIds(nextProductIds);
      try {
        calculateTotals(
          preloadedItems.map((item) => ({ unitPrice: item.unitPrice, qty: 1 })),
          nextDiscount,
        );
      } catch (error) {
        throw new BadRequestException(
          error instanceof Error ? error.message : 'Invalid discount',
        );
      }
    }

    draft.productIds = nextProductIds;
    draft.discount = nextProductIds.length === 0 ? '0.00' : nextDiscount;
    draft.paymentMethod = nextPaymentMethod;
    draft.amountReceived = nextAmountReceived;
    draft.customerName = nextCustomerName;

    return this.buildCartResponse(draft, preloadedItems);
  }

  async checkout(
    cashierId: number,
    headerIdempotencyKey?: string,
  ): Promise<ReceiptResponse> {
    const draft = this.getOrCreateDraft(cashierId);
    const idempotencyKey =
      headerIdempotencyKey?.trim() || draft.idempotencyKey;

    const receipt = await this.receiptsService.create(
      {
        items: draft.productIds.map((productId) => ({ productId, qty: 1 })),
        discount: draft.discount,
        paymentMethod: draft.paymentMethod,
        amountReceived:
          draft.paymentMethod === 'card'
            ? '0.00'
            : (draft.amountReceived ?? ''),
        customerName: draft.customerName,
      },
      idempotencyKey,
      cashierId,
    );

    this.clear(cashierId);
    return receipt;
  }

  private getOrCreateDraft(cashierId: number): CartDraft {
    let draft = this.carts.get(cashierId);
    if (!draft) {
      draft = createEmptyDraft();
      this.carts.set(cashierId, draft);
    }
    return draft;
  }

  private async loadCartItems(draft: CartDraft): Promise<CartItemResponse[]> {
    const items = await this.loadCartItemsByIds(draft.productIds);
    draft.productIds = items.map((item) => item.productId);
    return items;
  }

  private async loadCartItemsByIds(
    productIds: number[],
  ): Promise<CartItemResponse[]> {
    if (productIds.length === 0) {
      return [];
    }

    const products = await this.prisma.product.findMany({
      where: { id: { in: productIds }, deletedAt: null },
    });
    const byId = new Map(products.map((product) => [product.id, product]));

    const items: CartItemResponse[] = [];
    for (const productId of productIds) {
      const product = byId.get(productId);
      if (!product) continue;
      const unitPrice = decimalToEgp(product.price);
      items.push({
        productId: product.id,
        name: product.name,
        unitPrice,
        qty: 1,
        lineTotal: lineTotal(unitPrice, 1),
      });
    }
    return items;
  }

  private async buildCartResponse(
    draft: CartDraft,
    preloadedItems?: CartItemResponse[],
  ): Promise<CartResponse> {
    const items = preloadedItems ?? (await this.loadCartItems(draft));

    if (items.length === 0) {
      return {
        items: [],
        subtotal: '0.00',
        discount: '0.00',
        total: '0.00',
        paymentMethod: draft.paymentMethod,
        amountReceived: draft.amountReceived,
        changeGiven: null,
        customerName: draft.customerName || null,
        idempotencyKey: draft.idempotencyKey,
      };
    }

    let totals: { subtotal: string; discount: string; total: string };
    try {
      totals = calculateTotals(
        items.map((item) => ({ unitPrice: item.unitPrice, qty: 1 })),
        draft.discount,
      );
    } catch {
      draft.discount = '0.00';
      totals = calculateTotals(
        items.map((item) => ({ unitPrice: item.unitPrice, qty: 1 })),
        '0.00',
      );
    }

    let amountReceived = draft.amountReceived;
    let changeGiven: string | null = null;
    if (draft.paymentMethod === 'card') {
      amountReceived = totals.total;
      changeGiven = '0.00';
    } else if (draft.amountReceived !== null) {
      try {
        changeGiven = calculateChange(totals.total, draft.amountReceived);
      } catch {
        changeGiven = null;
      }
    }

    return {
      items,
      subtotal: totals.subtotal,
      discount: totals.discount,
      total: totals.total,
      paymentMethod: draft.paymentMethod,
      amountReceived,
      changeGiven,
      customerName: draft.customerName || null,
      idempotencyKey: draft.idempotencyKey,
    };
  }
}
