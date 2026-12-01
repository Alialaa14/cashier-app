import { Module } from '@nestjs/common';
import { ReceiptSettingsController } from './receipt-settings.controller.js';
import { ReceiptSettingsService } from './receipt-settings.service.js';

@Module({
  controllers: [ReceiptSettingsController],
  providers: [ReceiptSettingsService],
  exports: [ReceiptSettingsService],
})
export class ReceiptSettingsModule {}
