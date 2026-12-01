import { Controller, Get, Query } from '@nestjs/common';
import { Role } from '@prisma/client';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { IncomeReportQueryDto } from './dto/income-report.dto.js';
import { ReportsService, type IncomeReport } from './reports.service.js';

@Roles(Role.ADMIN)
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('income')
  income(@Query() query: IncomeReportQueryDto): Promise<IncomeReport> {
    return this.reportsService.income(query);
  }

  @Get('today')
  today(): Promise<IncomeReport> {
    return this.reportsService.today();
  }
}
