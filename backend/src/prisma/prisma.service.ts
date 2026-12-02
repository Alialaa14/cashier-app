import {
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Prisma, PrismaClient } from '@prisma/client';
import {
  createPrismaClientForConfig,
  type DatabaseProvider,
  resolveDatabaseConfig,
} from './database-config.js';

@Injectable()
export class PrismaService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);
  private readonly client: PrismaClient;
  readonly provider: DatabaseProvider;

  constructor(
    @Optional() @Inject(ConfigService) configService?: ConfigService,
  ) {
    const dbConfig = resolveDatabaseConfig({
      dbProvider:
        configService?.get<string>('DB_PROVIDER') ?? process.env.DB_PROVIDER,
      sqlitePath:
        configService?.get<string>('SQLITE_PATH') ?? process.env.SQLITE_PATH,
      databaseUrl:
        configService?.get<string>('DATABASE_URL') ?? process.env.DATABASE_URL,
    });

    this.provider = dbConfig.provider;
    this.client = createPrismaClientForConfig(dbConfig);
  }

  get user(): PrismaClient['user'] {
    return this.client.user;
  }

  get product(): PrismaClient['product'] {
    return this.client.product;
  }

  get receipt(): PrismaClient['receipt'] {
    return this.client.receipt;
  }

  get receiptItem(): PrismaClient['receiptItem'] {
    return this.client.receiptItem;
  }

  get receiptPrint(): PrismaClient['receiptPrint'] {
    return this.client.receiptPrint;
  }

  get counter(): PrismaClient['counter'] {
    return this.client.counter;
  }

  get setting(): PrismaClient['setting'] {
    return this.client.setting;
  }

  get expense(): PrismaClient['expense'] {
    return this.client.expense;
  }

  $connect(): Promise<void> {
    return this.client.$connect();
  }

  $disconnect(): Promise<void> {
    return this.client.$disconnect();
  }

  $transaction<R>(
    fn: (prisma: Prisma.TransactionClient) => Promise<R>,
    options?: {
      maxWait?: number;
      timeout?: number;
      isolationLevel?: Prisma.TransactionIsolationLevel;
    },
  ): Promise<R> {
    return this.client.$transaction(fn, options);
  }

  $queryRaw<T = unknown>(
    query: TemplateStringsArray | Prisma.Sql,
    ...values: unknown[]
  ): Promise<T> {
    return this.client.$queryRaw<T>(query, ...values);
  }

  $queryRawUnsafe<T = unknown>(
    query: string,
    ...values: unknown[]
  ): Promise<T> {
    return this.client.$queryRawUnsafe<T>(query, ...values);
  }

  $executeRaw(
    query: TemplateStringsArray | Prisma.Sql,
    ...values: unknown[]
  ): Promise<number> {
    return this.client.$executeRaw(query, ...values);
  }

  $executeRawUnsafe(
    query: string,
    ...values: unknown[]
  ): Promise<number> {
    return this.client.$executeRawUnsafe(query, ...values);
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
    if (this.provider === 'sqlite') {
      await this.applySqlitePragmas();
      this.logger.log(
        'Database connected with SQLite pragmas (WAL, synchronous=FULL, foreign_keys=ON, busy_timeout=5000)',
      );
    } else {
      this.logger.log('Database connected to PostgreSQL (Neon primary)');
    }
  }

  async applySqlitePragmas(): Promise<void> {
    // PRAGMAs return result rows in SQLite, so use $queryRawUnsafe.
    await this.$queryRawUnsafe('PRAGMA journal_mode=WAL');
    await this.$queryRawUnsafe('PRAGMA synchronous=FULL');
    await this.$queryRawUnsafe('PRAGMA foreign_keys=ON');
    await this.$queryRawUnsafe('PRAGMA busy_timeout=5000');
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
    this.logger.log('Database disconnected');
  }
}
