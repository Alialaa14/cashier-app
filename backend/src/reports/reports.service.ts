import {
  BadRequestException,
  Inject,
  Injectable,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { getCairoDateRange } from '../common/dates.js';
import { calculateIncomeSummary } from '../common/money.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { IncomeReportQueryDto } from './dto/income-report.dto.js';

export interface IncomeReport {
  totalSales: string;
  totalExpenses: string;
  net: string;
  from: string;
  to: string;
}

@Injectable()
export class ReportsService {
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

  async income(query: IncomeReportQueryDto = {}): Promise<IncomeReport> {
    let range: { start: Date; end: Date; from: string; to: string };
    try {
      range = getCairoDateRange(
        query.from?.trim() || undefined,
        query.to?.trim() || undefined,
        this.timeZone,
      );
    } catch (error) {
      throw new BadRequestException(
        error instanceof Error ? error.message : 'Invalid date range',
      );
    }

    const [receipts, expenses] = await Promise.all([
      this.prisma.receipt.findMany({
        where: {
          voidedAt: null,
          createdAt: {
            gte: range.start,
            lt: range.end,
          },
        },
        select: { total: true },
      }),
      this.prisma.expense.findMany({
        where: {
          spentAt: {
            gte: range.start,
            lt: range.end,
          },
        },
        select: { amount: true },
      }),
    ]);

    const summary = calculateIncomeSummary(
      receipts.map((r) => r.total),
      expenses.map((e) => e.amount),
    );

    return {
      ...summary,
      from: range.from,
      to: range.to,
    };
  }

  async today(): Promise<IncomeReport> {
    return this.income({});
  }
}
