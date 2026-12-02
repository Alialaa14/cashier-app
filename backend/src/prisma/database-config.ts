import { createRequire } from 'node:module';
import type { PrismaClient } from '@prisma/client';
import { PrismaClient as PostgresPrismaClient } from '@prisma/client';
import {
  ensureSqliteDirectory,
  resolveSqliteConfig,
} from './sqlite-config.js';

export type DatabaseProvider = 'postgresql' | 'sqlite';

export interface ResolvedDatabaseConfig {
  provider: DatabaseProvider;
  url: string;
  filePath: string | null;
}

const require = createRequire(import.meta.url);

type PrismaClientConstructor = new (options?: {
  datasources?: { db?: { url?: string } };
}) => PrismaClient;

export function isPostgresUrl(url: string): boolean {
  return /^postgres(ql)?:\/\//i.test(url.trim());
}

/**
 * Resolve the active database provider and connection URL.
 *
 * Priority (unless DB_PROVIDER overrides):
 * 1. Primary: Neon / PostgreSQL via DATABASE_URL (`postgresql://` or `postgres://`)
 * 2. Secondary: Local SQLite via `file:` DATABASE_URL, SQLITE_PATH, or default `./data/cashier.db`
 */
export function resolveDatabaseConfig(
  options: {
    dbProvider?: string;
    databaseUrl?: string;
    sqlitePath?: string;
    cwd?: string;
  } = {},
): ResolvedDatabaseConfig {
  const rawProvider = options.dbProvider?.trim().toLowerCase();
  const rawDatabaseUrl = options.databaseUrl?.trim();
  const rawSqlitePath = options.sqlitePath?.trim();

  if (rawProvider) {
    if (
      rawProvider === 'postgresql' ||
      rawProvider === 'postgres' ||
      rawProvider === 'neon'
    ) {
      if (!rawDatabaseUrl || !isPostgresUrl(rawDatabaseUrl)) {
        throw new Error(
          'DATABASE_URL must be a postgresql:// or postgres:// connection string when DB_PROVIDER is postgresql',
        );
      }
      return {
        provider: 'postgresql',
        url: rawDatabaseUrl,
        filePath: null,
      };
    }

    if (rawProvider === 'sqlite') {
      const sqliteConfig = resolveSqliteConfig({
        sqlitePath: rawSqlitePath,
        databaseUrl:
          rawDatabaseUrl && rawDatabaseUrl.startsWith('file:')
            ? rawDatabaseUrl
            : undefined,
        cwd: options.cwd,
      });
      return {
        provider: 'sqlite',
        url: sqliteConfig.url,
        filePath: sqliteConfig.filePath,
      };
    }

    throw new Error(
      'DB_PROVIDER must be "postgresql" (or "neon") or "sqlite"',
    );
  }

  if (rawDatabaseUrl) {
    if (isPostgresUrl(rawDatabaseUrl)) {
      return {
        provider: 'postgresql',
        url: rawDatabaseUrl,
        filePath: null,
      };
    }

    if (rawDatabaseUrl.startsWith('file:')) {
      const sqliteConfig = resolveSqliteConfig({
        sqlitePath: rawSqlitePath,
        databaseUrl: rawDatabaseUrl,
        cwd: options.cwd,
      });
      return {
        provider: 'sqlite',
        url: sqliteConfig.url,
        filePath: sqliteConfig.filePath,
      };
    }

    throw new Error(
      'DATABASE_URL must start with postgresql://, postgres:// (Neon), or file: (SQLite)',
    );
  }

  const sqliteConfig = resolveSqliteConfig({
    sqlitePath: rawSqlitePath,
    cwd: options.cwd,
  });
  return {
    provider: 'sqlite',
    url: sqliteConfig.url,
    filePath: sqliteConfig.filePath,
  };
}

/**
 * Instantiate the PrismaClient matching the resolved database provider.
 */
export function createPrismaClientForConfig(
  config: ResolvedDatabaseConfig,
): PrismaClient {
  if (config.provider === 'postgresql') {
    return new PostgresPrismaClient({
      datasources: { db: { url: config.url } },
    });
  }

  ensureSqliteDirectory(config.filePath);
  const { PrismaClient: SqlitePrismaClient } = require('.prisma/sqlite-client') as {
    PrismaClient: PrismaClientConstructor;
  };
  return new SqlitePrismaClient({
    datasources: { db: { url: config.url } },
  });
}

/**
 * Build a case-insensitive text filter compatible with both PostgreSQL and SQLite.
 * PostgreSQL requires `mode: 'insensitive'`, whereas SQLite LIKE is case-insensitive
 * for ASCII and rejects the `mode` property in Prisma Client validation.
 */
export function containsText(
  value: string,
  provider?: DatabaseProvider,
): { contains: string } | { contains: string; mode: 'insensitive' } {
  return provider === 'postgresql'
    ? { contains: value, mode: 'insensitive' }
    : { contains: value };
}
