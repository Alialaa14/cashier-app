import {
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaClient } from '@prisma/client';
import {
  ensureSqliteDirectory,
  resolveSqliteConfig,
} from './sqlite-config.js';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);

  constructor(
    @Optional() @Inject(ConfigService) configService?: ConfigService,
  ) {
    const sqliteConfig = resolveSqliteConfig({
      sqlitePath:
        configService?.get<string>('SQLITE_PATH') ?? process.env.SQLITE_PATH,
      databaseUrl:
        configService?.get<string>('DATABASE_URL') ?? process.env.DATABASE_URL,
    });
    ensureSqliteDirectory(sqliteConfig.filePath);

    super({
      datasources: {
        db: { url: sqliteConfig.url },
      },
    });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
    await this.applySqlitePragmas();
    this.logger.log(
      'Database connected with SQLite pragmas (WAL, synchronous=FULL, foreign_keys=ON, busy_timeout=5000)',
    );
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
