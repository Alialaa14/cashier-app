import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { resolve } from 'node:path';
import { AuthModule } from './auth/index.js';
import { ExpensesModule } from './expenses/index.js';
import { HealthController } from './health/health.controller.js';
import { PrismaModule } from './prisma/index.js';
import { ProductsModule } from './products/index.js';
import { ReceiptSettingsModule } from './receipt-settings/index.js';
import { ReceiptsModule } from './receipts/index.js';
import { ReportsModule } from './reports/index.js';
import { UsersModule } from './users/index.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [
        resolve(process.cwd(), 'backend', '.env'),
        resolve(process.cwd(), '.env'),
      ],
    }),
    PrismaModule,
    AuthModule,
    UsersModule,
    ProductsModule,
    ExpensesModule,
    ReceiptSettingsModule,
    ReceiptsModule,
    ReportsModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
