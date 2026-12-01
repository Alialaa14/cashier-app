import { Body, Controller, Get, Put } from '@nestjs/common';
import { Role } from '@prisma/client';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { SaveReceiptSettingsDto } from './dto/receipt-settings.dto.js';
import {
  ReceiptSettingsService,
  type ReceiptSettings,
} from './receipt-settings.service.js';

@Controller('receipt-settings')
export class ReceiptSettingsController {
  constructor(
    private readonly receiptSettingsService: ReceiptSettingsService,
  ) {}

  @Get()
  get(): Promise<ReceiptSettings> {
    return this.receiptSettingsService.get();
  }

  @Roles(Role.ADMIN)
  @Put()
  save(@Body() dto: SaveReceiptSettingsDto): Promise<ReceiptSettings> {
    return this.receiptSettingsService.save(dto);
  }
}
