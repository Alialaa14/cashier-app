import { Inject, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, type Expense } from '@prisma/client';
import type { PublicUser } from '../auth/auth.types.js';
import { getCairoDateRange } from '../common/dates.js';
import { decimalToEgp, normalizeEgp } from '../common/money.js';
import { containsText, PrismaService } from '../prisma/index.js';
import type {
  CreateExpenseDto,
  ListExpensesQueryDto,
  UpdateExpenseDto,
} from './dto/expense.dto.js';

export interface ExpenseResponse {
  id: number;
  title: string;
  amount: string;
  note: string | null;
  spentAt: string;
  createdById: number;
  createdAt: string;
  updatedAt: string;
}

export interface ExpenseDetailResponse extends ExpenseResponse {
  createdBy: PublicUser;
}

const EXPENSE_CREATOR_SELECT = {
  id: true,
  username: true,
  fullName: true,
  role: true,
  isActive: true,
} satisfies Prisma.UserSelect;

function toExpenseResponse(expense: Expense): ExpenseResponse {
  return {
    id: expense.id,
    title: expense.title,
    amount: decimalToEgp(expense.amount),
    note: expense.note,
    spentAt: expense.spentAt.toISOString(),
    createdById: expense.createdById,
    createdAt: expense.createdAt.toISOString(),
    updatedAt: expense.updatedAt.toISOString(),
  };
}

function toExpenseDetailResponse(
  expense: Expense & { createdBy: PublicUser },
): ExpenseDetailResponse {
  return {
    ...toExpenseResponse(expense),
    createdBy: expense.createdBy,
  };
}

@Injectable()
export class ExpensesService {
  private readonly timeZone: string;

  constructor(
    private readonly prisma: PrismaService,
    @Optional() @Inject(ConfigService) configService?: ConfigService,
  ) {
    this.timeZone =
      configService?.get<string>('APP_TIMEZONE') ??
      process.env.APP_TIMEZONE ??
      'Africa/Cairo';
  }

  async findAll(query: ListExpensesQueryDto): Promise<ExpenseResponse[]> {
    const where: Prisma.ExpenseWhereInput = {};
    const needle = (query.search ?? '').trim();

    if (needle) {
      where.OR = [
        { title: containsText(needle, this.prisma.provider) },
        { note: containsText(needle, this.prisma.provider) },
      ];
    }

    if (query.from || query.to) {
      const spentAtFilter: Prisma.DateTimeFilter = {};
      if (query.from && query.to) {
        const range = getCairoDateRange(query.from, query.to, this.timeZone);
        spentAtFilter.gte = range.start;
        spentAtFilter.lt = range.end;
      } else if (query.from) {
        const range = getCairoDateRange(query.from, query.from, this.timeZone);
        spentAtFilter.gte = range.start;
      } else if (query.to) {
        const range = getCairoDateRange(query.to, query.to, this.timeZone);
        spentAtFilter.lt = range.end;
      }
      where.spentAt = spentAtFilter;
    }

    if (query.minAmount || query.maxAmount) {
      const amountFilter: Prisma.DecimalFilter = {};
      if (query.minAmount) {
        amountFilter.gte = new Prisma.Decimal(normalizeEgp(query.minAmount));
      }
      if (query.maxAmount) {
        amountFilter.lte = new Prisma.Decimal(normalizeEgp(query.maxAmount));
      }
      where.amount = amountFilter;
    }

    const expenses = await this.prisma.expense.findMany({
      where,
      orderBy: [{ spentAt: 'desc' }, { id: 'desc' }],
    });

    return expenses.map(toExpenseResponse);
  }

  async findOne(id: number): Promise<ExpenseDetailResponse> {
    const expense = await this.prisma.expense.findUnique({
      where: { id },
      include: { createdBy: { select: EXPENSE_CREATOR_SELECT } },
    });
    if (!expense) {
      throw new NotFoundException('Expense not found');
    }
    return toExpenseDetailResponse(expense);
  }

  async create(
    actorId: number,
    dto: CreateExpenseDto,
  ): Promise<ExpenseDetailResponse> {
    const expense = await this.prisma.expense.create({
      data: {
        title: dto.title,
        amount: new Prisma.Decimal(normalizeEgp(dto.amount)),
        note: dto.note?.trim() || null,
        spentAt: new Date(dto.spentAt),
        createdById: actorId,
      },
      include: { createdBy: { select: EXPENSE_CREATOR_SELECT } },
    });

    return toExpenseDetailResponse(expense);
  }

  async update(
    id: number,
    dto: UpdateExpenseDto,
  ): Promise<ExpenseDetailResponse> {
    const existing = await this.prisma.expense.findUnique({
      where: { id },
      include: { createdBy: { select: EXPENSE_CREATOR_SELECT } },
    });
    if (!existing) {
      throw new NotFoundException('Expense not found');
    }

    const data: Prisma.ExpenseUpdateInput = {};
    if (dto.title !== undefined) data.title = dto.title;
    if (dto.amount !== undefined) {
      data.amount = new Prisma.Decimal(normalizeEgp(dto.amount));
    }
    if (dto.note !== undefined) {
      data.note = dto.note === null ? null : dto.note.trim() || null;
    }
    if (dto.spentAt !== undefined) {
      data.spentAt = new Date(dto.spentAt);
    }

    if (Object.keys(data).length === 0) {
      return toExpenseDetailResponse(existing);
    }

    const updated = await this.prisma.expense.update({
      where: { id },
      data,
      include: { createdBy: { select: EXPENSE_CREATOR_SELECT } },
    });

    return toExpenseDetailResponse(updated);
  }

  async remove(id: number): Promise<{ ok: true }> {
    const existing = await this.prisma.expense.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Expense not found');
    }

    await this.prisma.expense.delete({ where: { id } });
    return { ok: true };
  }
}
