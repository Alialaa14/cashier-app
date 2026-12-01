import { PrismaClient } from '@prisma/client';
import { mockDeep, type DeepMockProxy } from 'vitest-mock-extended';
import type { PrismaService } from '../prisma/prisma.service.js';
import {
  defaultReceiptSettings,
  RECEIPT_SETTINGS_KEY,
  ReceiptSettingsService,
} from './receipt-settings.service.js';

describe('ReceiptSettingsService', () => {
  let prisma: DeepMockProxy<PrismaClient>;
  let service: ReceiptSettingsService;

  beforeEach(() => {
    prisma = mockDeep<PrismaClient>();
    service = new ReceiptSettingsService(prisma as unknown as PrismaService);
  });

  it('returns default settings when no setting row exists', async () => {
    prisma.setting.findUnique.mockResolvedValue(null);

    await expect(service.get()).resolves.toEqual(defaultReceiptSettings());
  });

  it('saves and reads custom receipt settings', async () => {
    const next = {
      ...defaultReceiptSettings(),
      shopName: 'صالون النخبة',
      paperWidth: 58 as const,
      showTaxNumber: true,
      taxNumber: '123-456-789',
    };

    prisma.setting.upsert.mockResolvedValue({
      key: RECEIPT_SETTINGS_KEY,
      value: JSON.stringify(next),
    });
    prisma.setting.findUnique.mockResolvedValue({
      key: RECEIPT_SETTINGS_KEY,
      value: JSON.stringify(next),
    });

    await expect(service.save(next)).resolves.toEqual(next);
    await expect(service.get()).resolves.toEqual(next);
  });
});
