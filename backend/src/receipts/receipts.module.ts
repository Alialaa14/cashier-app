import { Module } from '@nestjs/common';
import { ReceiptSettingsModule } from '../receipt-settings/receipt-settings.module.js';
import { CartService } from './cart.service.js';
import { ReceiptsController } from './receipts.controller.js';
import { ReceiptsService } from './receipts.service.js';

@Module({
  imports: [ReceiptSettingsModule],
  controllers: [ReceiptsController],
  providers: [ReceiptsService, CartService],
  exports: [ReceiptsService, CartService],
})
export class ReceiptsModule {}
