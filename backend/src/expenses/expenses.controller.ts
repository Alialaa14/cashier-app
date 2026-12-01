import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import type { PublicUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import {
  CreateExpenseDto,
  ListExpensesQueryDto,
  UpdateExpenseDto,
} from './dto/expense.dto.js';
import {
  ExpensesService,
  type ExpenseDetailResponse,
  type ExpenseResponse,
} from './expenses.service.js';

@Roles(Role.ADMIN)
@Controller('expenses')
export class ExpensesController {
  constructor(private readonly expensesService: ExpensesService) {}

  @Get()
  findAll(@Query() query: ListExpensesQueryDto): Promise<ExpenseResponse[]> {
    return this.expensesService.findAll(query);
  }

  @Get(':id')
  findOne(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ExpenseDetailResponse> {
    return this.expensesService.findOne(id);
  }

  @Post()
  create(
    @CurrentUser() currentUser: PublicUser,
    @Body() dto: CreateExpenseDto,
  ): Promise<ExpenseDetailResponse> {
    return this.expensesService.create(currentUser.id, dto);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateExpenseDto,
  ): Promise<ExpenseDetailResponse> {
    return this.expensesService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number): Promise<{ ok: true }> {
    return this.expensesService.remove(id);
  }
}
