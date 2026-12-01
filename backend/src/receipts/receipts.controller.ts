import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import type { PublicUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { CartService, type CartResponse } from './cart.service.js';
import {
  AddCartItemDto,
  CreateReceiptDto,
  ListReceiptsQueryDto,
  UpdateCartDto,
  UpdateReceiptDto,
} from './dto/receipt.dto.js';
import {
  ReceiptsService,
  type PaginatedReceipts,
  type ReceiptResponse,
} from './receipts.service.js';

@Controller('receipts')
export class ReceiptsController {
  constructor(
    private readonly receiptsService: ReceiptsService,
    private readonly cartService: CartService,
  ) {}

  @Get('cart')
  getCart(@CurrentUser() currentUser: PublicUser): Promise<CartResponse> {
    return this.cartService.getCart(currentUser.id);
  }

  @Post('cart/items')
  addCartItem(
    @CurrentUser() currentUser: PublicUser,
    @Body() dto: AddCartItemDto,
  ): Promise<CartResponse> {
    return this.cartService.addItem(currentUser.id, dto);
  }

  @Delete('cart/items/:productId')
  removeCartItem(
    @CurrentUser() currentUser: PublicUser,
    @Param('productId', ParseIntPipe) productId: number,
  ): Promise<CartResponse> {
    return this.cartService.removeItem(currentUser.id, productId);
  }

  @Patch('cart')
  updateCart(
    @CurrentUser() currentUser: PublicUser,
    @Body() dto: UpdateCartDto,
  ): Promise<CartResponse> {
    return this.cartService.updateCart(currentUser.id, dto);
  }

  @Delete('cart')
  clearCart(@CurrentUser() currentUser: PublicUser): CartResponse {
    return this.cartService.clear(currentUser.id);
  }

  @Post('cart/checkout')
  checkoutCart(
    @CurrentUser() currentUser: PublicUser,
    @Headers('idempotency-key') idempotencyKey?: string,
  ): Promise<ReceiptResponse> {
    return this.cartService.checkout(currentUser.id, idempotencyKey);
  }

  @Post()
  create(
    @CurrentUser() currentUser: PublicUser,
    @Body() dto: CreateReceiptDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ): Promise<ReceiptResponse> {
    return this.receiptsService.create(dto, idempotencyKey, currentUser.id);
  }

  @Get()
  findAll(@Query() query: ListReceiptsQueryDto): Promise<PaginatedReceipts> {
    return this.receiptsService.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number): Promise<ReceiptResponse> {
    return this.receiptsService.findOne(id);
  }

  @Patch(':id')
  update(
    @CurrentUser() currentUser: PublicUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateReceiptDto,
  ): Promise<ReceiptResponse> {
    return this.receiptsService.update(id, dto, currentUser.id);
  }

  @Post(':id/print')
  @HttpCode(HttpStatus.OK)
  print(
    @CurrentUser() currentUser: PublicUser,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ReceiptResponse> {
    return this.receiptsService.print(id, currentUser.id);
  }
}
