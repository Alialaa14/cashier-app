import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import type { PublicUser } from '../auth/auth.types.js';
import { getCairoDateRange } from '../common/dates.js';
import {
  calculateChange,
  calculateTotals,
  decimalToEgp,
  lineTotal,
  normalizeEgp,
} from '../common/money.js';
import { containsText, PrismaService } from '../prisma/index.js';
import type { PageMeta } from '../products/products.service.js';
import {
  defaultReceiptSettings,
  ReceiptSettingsService,
  type ReceiptSettings,
} from '../receipt-settings/receipt-settings.service.js';
import type {
  CreateReceiptDto,
  CreateReceiptItemDto,
  ListReceiptsQueryDto,
  UpdateReceiptDto,
} from './dto/receipt.dto.js';

export const RECEIPT_COUNTER_KEY = 'receiptNo';
const INITIAL_RECEIPT_NUMBER = 1001;

export interface ReceiptItemResponse {
  productId: number | null;
  nameSnapshot: string;
  unitPrice: string;
  qty: number;
  lineTotal: string;
}

export interface ReceiptPrintResponse {
  isReprint: boolean;
  printedAt: string;
}

export interface ReceiptResponse {
  id: number;
  receiptNo: number;
  subtotal: string;
  discount: string;
  total: string;
  paymentMethod: string;
  amountReceived: string;
  changeGiven: string;
  customerName: string | null;
  createdAt: string;
  updatedById: number | null;
  updatedBy: PublicUser | null;
  updatedAt: string | null;
  items: ReceiptItemResponse[];
  settings: ReceiptSettings;
  prints: ReceiptPrintResponse[];
}

export interface PaginatedReceipts {
  data: ReceiptResponse[];
  meta: PageMeta;
}

const RECEIPT_USER_SELECT = {
  id: true,
  username: true,
  fullName: true,
  role: true,
  isActive: true,
} satisfies Prisma.UserSelect;

const RECEIPT_INCLUDE = {
  items: { orderBy: { id: 'asc' as const } },
  prints: { orderBy: [{ printedAt: 'asc' as const }, { id: 'asc' as const }] },
  updatedBy: { select: RECEIPT_USER_SELECT },
} satisfies Prisma.ReceiptInclude;

type ReceiptWithRelations = Prisma.ReceiptGetPayload<{
  include: typeof RECEIPT_INCLUDE;
}>;

function parseSettingsSnapshot(raw: string): ReceiptSettings {
  try {
    const parsed = JSON.parse(raw) as Partial<ReceiptSettings>;
    return {
      ...defaultReceiptSettings(),
      ...parsed,
      paperWidth: parsed.paperWidth === 58 ? 58 : 80,
    };
  } catch {
    return defaultReceiptSettings();
  }
}

export function toReceiptResponse(receipt: ReceiptWithRelations): ReceiptResponse {
  return {
    id: receipt.id,
    receiptNo: receipt.receiptNo,
    subtotal: decimalToEgp(receipt.subtotal),
    discount: decimalToEgp(receipt.discount),
    total: decimalToEgp(receipt.total),
    paymentMethod: receipt.paymentMethod,
    amountReceived: decimalToEgp(receipt.amountReceived),
    changeGiven: decimalToEgp(receipt.changeGiven),
    customerName: receipt.customerName,
    createdAt: receipt.createdAt.toISOString(),
    updatedById: receipt.updatedById ?? null,
    updatedBy: receipt.updatedBy ?? null,
    updatedAt: receipt.updatedAt ? receipt.updatedAt.toISOString() : null,
    items: receipt.items.map((item) => ({
      productId: item.productId ?? null,
      nameSnapshot: item.nameSnapshot,
      unitPrice: decimalToEgp(item.unitPrice),
      qty: item.qty,
      lineTotal: decimalToEgp(item.lineTotal),
    })),
    settings: parseSettingsSnapshot(receipt.settingsSnapshot),
    prints: receipt.prints.map((print) => ({
      isReprint: print.isReprint,
      printedAt: print.printedAt.toISOString(),
    })),
  };
}

@Injectable()
export class ReceiptsService {
  private readonly timeZone: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly receiptSettingsService: ReceiptSettingsService,
    @Optional() @Inject(ConfigService) configService?: ConfigService,
  ) {
    this.timeZone =
      configService?.get<string>('APP_TIMEZONE') ??
      process.env.APP_TIMEZONE ??
      'Africa/Cairo';
  }

  async create(
    dto: CreateReceiptDto,
    rawIdempotencyKey: string | undefined,
    cashierId: number,
  ): Promise<ReceiptResponse> {
    const idempotencyKey = rawIdempotencyKey?.trim();
    if (!idempotencyKey) {
      throw new BadRequestException('Idempotency-Key header is required');
    }

    const existing = await this.prisma.receipt.findUnique({
      where: { idempotencyKey },
      include: RECEIPT_INCLUDE,
    });
    if (existing) {
      return toReceiptResponse(existing);
    }

    this.validateItemInputs(dto.items);

    const productIds = dto.items.map((item) => item.productId);

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const replay = await tx.receipt.findUnique({
          where: { idempotencyKey },
          include: RECEIPT_INCLUDE,
        });
        if (replay) {
          return replay;
        }

        const dbProducts = await tx.product.findMany({
          where: { id: { in: productIds }, deletedAt: null },
        });
        const productById = new Map(
          dbProducts.map((product) => [product.id, product]),
        );

        const lines = dto.items.map((item) => {
          const product = productById.get(item.productId);
          if (!product) {
            throw new BadRequestException('إحدى الخدمات المختارة لم تعد متاحة');
          }
          const unitPrice = decimalToEgp(product.price);
          return {
            productId: product.id,
            nameSnapshot: product.name,
            unitPrice,
            qty: 1,
            lineTotal: lineTotal(unitPrice, 1),
          };
        });

        const { totals, normalizedReceived, changeGiven } =
          this.computeReceiptPayment(
            lines,
            dto.discount?.trim() || '0.00',
            dto.paymentMethod,
            dto.amountReceived,
          );

        const counter = await tx.counter.upsert({
          where: { key: RECEIPT_COUNTER_KEY },
          update: { value: { increment: 1 } },
          create: { key: RECEIPT_COUNTER_KEY, value: INITIAL_RECEIPT_NUMBER },
        });

        const settingsSnapshot = await this.receiptSettingsService.get(tx);
        const customerName = dto.customerName?.trim() || null;

        return tx.receipt.create({
          data: {
            receiptNo: counter.value,
            idempotencyKey,
            subtotal: new Prisma.Decimal(totals.subtotal),
            discount: new Prisma.Decimal(totals.discount),
            total: new Prisma.Decimal(totals.total),
            paymentMethod: dto.paymentMethod,
            amountReceived: new Prisma.Decimal(normalizedReceived),
            changeGiven: new Prisma.Decimal(changeGiven),
            customerName,
            settingsSnapshot: JSON.stringify(settingsSnapshot),
            createdById: cashierId,
            items: {
              create: lines.map((line) => ({
                productId: line.productId,
                nameSnapshot: line.nameSnapshot,
                unitPrice: new Prisma.Decimal(line.unitPrice),
                qty: line.qty,
                lineTotal: new Prisma.Decimal(line.lineTotal),
              })),
            },
          },
          include: RECEIPT_INCLUDE,
        });
      });

      return toReceiptResponse(created);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const existingReceipt = await this.prisma.receipt.findUnique({
          where: { idempotencyKey },
          include: RECEIPT_INCLUDE,
        });
        if (existingReceipt) {
          return toReceiptResponse(existingReceipt);
        }
      }
      throw error;
    }
  }

  async findAll(query: ListReceiptsQueryDto): Promise<PaginatedReceipts> {
    const page = Math.max(query.page ?? 1, 1);
    const limit = Math.min(Math.max(query.limit ?? 20, 1), 100);
    const needle = (query.search ?? '').trim();

    const where: Prisma.ReceiptWhereInput = {
      voidedAt: null,
    };

    if (query.from || query.to) {
      const createdAtFilter: Prisma.DateTimeFilter = {};
      if (query.from && query.to) {
        const range = getCairoDateRange(query.from, query.to, this.timeZone);
        createdAtFilter.gte = range.start;
        createdAtFilter.lt = range.end;
      } else if (query.from) {
        const range = getCairoDateRange(query.from, query.from, this.timeZone);
        createdAtFilter.gte = range.start;
      } else if (query.to) {
        const range = getCairoDateRange(query.to, query.to, this.timeZone);
        createdAtFilter.lt = range.end;
      }
      where.createdAt = createdAtFilter;
    }

    if (needle) {
      const orConditions: Prisma.ReceiptWhereInput[] = [
        { customerName: containsText(needle, this.prisma.provider) },
        {
          items: {
            some: {
              nameSnapshot: containsText(needle, this.prisma.provider),
            },
          },
        },
      ];
      if (/^\d+$/.test(needle)) {
        const numericNo = Number(needle);
        if (Number.isSafeInteger(numericNo)) {
          orConditions.push({ receiptNo: numericNo });
        }
      }
      where.OR = orConditions;
    }

    const [receipts, total] = await Promise.all([
      this.prisma.receipt.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        include: RECEIPT_INCLUDE,
      }),
      this.prisma.receipt.count({ where }),
    ]);

    return {
      data: receipts.map(toReceiptResponse),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: number): Promise<ReceiptResponse> {
    const receipt = await this.prisma.receipt.findUnique({
      where: { id },
      include: RECEIPT_INCLUDE,
    });
    if (!receipt) {
      throw new NotFoundException('Receipt not found');
    }
    return toReceiptResponse(receipt);
  }

  async update(
    id: number,
    dto: UpdateReceiptDto,
    actorId: number,
  ): Promise<ReceiptResponse> {
    if (dto.items !== undefined) {
      this.validateItemInputs(dto.items);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.receipt.findUnique({
        where: { id },
        include: RECEIPT_INCLUDE,
      });
      if (!existing || existing.voidedAt !== null) {
        throw new NotFoundException('Receipt not found');
      }

      const lines =
        dto.items !== undefined
          ? await this.resolveUpdatedLines(tx, dto.items, existing.items)
          : existing.items.map((item) => ({
              productId: item.productId,
              nameSnapshot: item.nameSnapshot,
              unitPrice: decimalToEgp(item.unitPrice),
              qty: item.qty,
              lineTotal: decimalToEgp(item.lineTotal),
            }));

      const nextDiscount =
        dto.discount !== undefined
          ? dto.discount.trim() || '0.00'
          : decimalToEgp(existing.discount);
      const nextPaymentMethod =
        dto.paymentMethod ??
        (existing.paymentMethod === 'card' ? 'card' : 'cash');
      const rawAmountReceived =
        dto.amountReceived !== undefined
          ? dto.amountReceived
          : nextPaymentMethod === 'cash'
            ? decimalToEgp(existing.amountReceived)
            : undefined;
      const nextCustomerName =
        dto.customerName !== undefined
          ? dto.customerName?.trim() || null
          : existing.customerName;

      const { totals, normalizedReceived, changeGiven } =
        this.computeReceiptPayment(
          lines,
          nextDiscount,
          nextPaymentMethod,
          rawAmountReceived,
        );

      return tx.receipt.update({
        where: { id },
        data: {
          subtotal: new Prisma.Decimal(totals.subtotal),
          discount: new Prisma.Decimal(totals.discount),
          total: new Prisma.Decimal(totals.total),
          paymentMethod: nextPaymentMethod,
          amountReceived: new Prisma.Decimal(normalizedReceived),
          changeGiven: new Prisma.Decimal(changeGiven),
          customerName: nextCustomerName,
          updatedById: actorId,
          updatedAt: new Date(),
          ...(dto.items !== undefined
            ? {
                items: {
                  deleteMany: {},
                  create: lines.map((line) => ({
                    productId: line.productId,
                    nameSnapshot: line.nameSnapshot,
                    unitPrice: new Prisma.Decimal(line.unitPrice),
                    qty: line.qty,
                    lineTotal: new Prisma.Decimal(line.lineTotal),
                  })),
                },
              }
            : {}),
        },
        include: RECEIPT_INCLUDE,
      });
    });

    return toReceiptResponse(updated);
  }

  private validateItemInputs(items: CreateReceiptItemDto[]): void {
    if (!items || items.length === 0) {
      throw new BadRequestException('اختر خدمة واحدة على الأقل');
    }

    const seenProductIds = new Set<number>();
    for (const item of items) {
      if (item.qty !== 1) {
        throw new BadRequestException('الكمية يجب أن تكون 1 لكل خدمة');
      }
      if (seenProductIds.has(item.productId)) {
        throw new BadRequestException('لا يمكن تكرار نفس الخدمة في نفس الفاتورة');
      }
      seenProductIds.add(item.productId);
    }
  }

  private async resolveUpdatedLines(
    tx: Prisma.TransactionClient,
    items: CreateReceiptItemDto[],
    existingItems: ReceiptWithRelations['items'],
  ) {
    const existingByProductId = new Map<
      number,
      ReceiptWithRelations['items'][number]
    >();
    for (const item of existingItems) {
      if (item.productId !== null) {
        existingByProductId.set(item.productId, item);
      }
    }

    const newProductIds = items
      .map((item) => item.productId)
      .filter((productId) => !existingByProductId.has(productId));

    const dbProducts =
      newProductIds.length > 0
        ? await tx.product.findMany({
            where: { id: { in: newProductIds }, deletedAt: null },
          })
        : [];
    const productById = new Map(
      dbProducts.map((product) => [product.id, product]),
    );

    return items.map((item) => {
      const preserved = existingByProductId.get(item.productId);
      if (preserved) {
        return {
          productId: preserved.productId,
          nameSnapshot: preserved.nameSnapshot,
          unitPrice: decimalToEgp(preserved.unitPrice),
          qty: 1,
          lineTotal: decimalToEgp(preserved.lineTotal),
        };
      }

      const product = productById.get(item.productId);
      if (!product) {
        throw new BadRequestException('إحدى الخدمات المختارة لم تعد متاحة');
      }
      const unitPrice = decimalToEgp(product.price);
      return {
        productId: product.id,
        nameSnapshot: product.name,
        unitPrice,
        qty: 1,
        lineTotal: lineTotal(unitPrice, 1),
      };
    });
  }

  private computeReceiptPayment(
    lines: { unitPrice: string; qty: number }[],
    discount: string,
    paymentMethod: 'cash' | 'card',
    amountReceived?: string | null,
  ) {
    try {
      const totals = calculateTotals(
        lines.map((line) => ({ unitPrice: line.unitPrice, qty: line.qty })),
        discount,
      );

      if (paymentMethod === 'card') {
        return {
          totals,
          normalizedReceived: totals.total,
          changeGiven: '0.00',
        };
      }

      if (!amountReceived || !amountReceived.trim()) {
        throw new Error('Check the amount received');
      }
      const normalizedReceived = normalizeEgp(amountReceived);
      const changeGiven = calculateChange(totals.total, normalizedReceived);
      return { totals, normalizedReceived, changeGiven };
    } catch (error) {
      throw new BadRequestException(
        error instanceof Error
          ? error.message
          : 'Check receipt totals and payment amount',
      );
    }
  }

  async print(id: number, printedById: number): Promise<ReceiptResponse> {
    const updated = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.receipt.findUnique({
        where: { id },
        select: { id: true },
      });
      if (!existing) {
        throw new NotFoundException('Receipt not found');
      }

      const printCount = await tx.receiptPrint.count({
        where: { receiptId: id },
      });

      await tx.receiptPrint.create({
        data: {
          receiptId: id,
          printedById,
          isReprint: printCount > 0,
        },
      });

      return tx.receipt.findUniqueOrThrow({
        where: { id },
        include: RECEIPT_INCLUDE,
      });
    });

    return toReceiptResponse(updated);
  }
}
