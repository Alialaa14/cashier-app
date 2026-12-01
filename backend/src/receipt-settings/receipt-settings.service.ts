import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import type { SaveReceiptSettingsDto } from './dto/receipt-settings.dto.js';

export const RECEIPT_SETTINGS_KEY = 'receipt_settings';

export interface ReceiptSettings {
  shopName: string;
  address: string;
  phone: string;
  logoText: string;
  footer: string;
  taxNumber: string;
  showAddress: boolean;
  showPhone: boolean;
  showTaxNumber: boolean;
  showFooter: boolean;
  showLogo: boolean;
  paperWidth: 58 | 80;
}

export function defaultReceiptSettings(): ReceiptSettings {
  return {
    shopName: 'صالون القمة',
    address: '١٢ شارع التحرير، القاهرة',
    phone: '01000000000',
    logoText: 'PQ',
    footer: 'شكراً لزيارتكم',
    taxNumber: '',
    showAddress: true,
    showPhone: true,
    showTaxNumber: false,
    showFooter: true,
    showLogo: true,
    paperWidth: 80,
  };
}

@Injectable()
export class ReceiptSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async get(tx?: Prisma.TransactionClient): Promise<ReceiptSettings> {
    const client = tx ?? this.prisma;
    const row = await client.setting.findUnique({
      where: { key: RECEIPT_SETTINGS_KEY },
    });

    if (!row) {
      return defaultReceiptSettings();
    }

    try {
      const parsed = JSON.parse(row.value) as Partial<ReceiptSettings>;
      return {
        ...defaultReceiptSettings(),
        ...parsed,
        paperWidth: parsed.paperWidth === 58 ? 58 : 80,
      };
    } catch {
      return defaultReceiptSettings();
    }
  }

  async save(dto: SaveReceiptSettingsDto): Promise<ReceiptSettings> {
    const normalized: ReceiptSettings = {
      shopName: dto.shopName,
      address: dto.address,
      phone: dto.phone,
      logoText: dto.logoText,
      footer: dto.footer,
      taxNumber: dto.taxNumber,
      showAddress: dto.showAddress,
      showPhone: dto.showPhone,
      showTaxNumber: dto.showTaxNumber,
      showFooter: dto.showFooter,
      showLogo: dto.showLogo,
      paperWidth: dto.paperWidth,
    };

    await this.prisma.setting.upsert({
      where: { key: RECEIPT_SETTINGS_KEY },
      update: { value: JSON.stringify(normalized) },
      create: {
        key: RECEIPT_SETTINGS_KEY,
        value: JSON.stringify(normalized),
      },
    });

    return normalized;
  }
}
