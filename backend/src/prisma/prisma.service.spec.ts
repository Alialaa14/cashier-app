import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { containsText, resolveDatabaseConfig } from './database-config.js';
import { PrismaService } from './prisma.service.js';
import { resolveSqliteConfig } from './sqlite-config.js';

describe('PrismaService & dual database config', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it('resolves SQLITE_PATH with connection_limit=1', () => {
    const resolved = resolveSqliteConfig({
      sqlitePath: './data/cashier.db',
      cwd: 'C:\\shop',
    });

    expect(resolved.filePath).toBe(path.resolve('C:\\shop', './data/cashier.db'));
    expect(resolved.url).toContain('connection_limit=1');
    expect(resolved.url.startsWith('file:')).toBe(true);
  });

  it('prefers Neon / PostgreSQL DATABASE_URL over SQLITE_PATH as primary option', () => {
    const neonUrl =
      'postgresql://user:pass@ep-cool.us-east-2.aws.neon.tech/neondb?sslmode=require';
    const resolved = resolveDatabaseConfig({
      databaseUrl: neonUrl,
      sqlitePath: './data/cashier.db',
    });

    expect(resolved).toEqual({
      provider: 'postgresql',
      url: neonUrl,
      filePath: null,
    });
  });

  it('switches to secondary SQLite option when DB_PROVIDER=sqlite even if Neon DATABASE_URL is set', () => {
    const resolved = resolveDatabaseConfig({
      dbProvider: 'sqlite',
      databaseUrl:
        'postgresql://user:pass@ep-cool.us-east-2.aws.neon.tech/neondb?sslmode=require',
      sqlitePath: './data/cashier.db',
      cwd: 'C:\\shop',
    });

    expect(resolved.provider).toBe('sqlite');
    expect(resolved.filePath).toBe(path.resolve('C:\\shop', './data/cashier.db'));
    expect(resolved.url).toContain('connection_limit=1');
  });

  it('throws when DB_PROVIDER=postgresql without a postgres DATABASE_URL', () => {
    expect(() =>
      resolveDatabaseConfig({
        dbProvider: 'postgresql',
        databaseUrl: 'file:./data/cashier.db',
      }),
    ).toThrow(/DATABASE_URL must be a postgresql:\/\//);
  });

  it('formats case-insensitive search filters per provider', () => {
    expect(containsText('hair', 'postgresql')).toEqual({
      contains: 'hair',
      mode: 'insensitive',
    });
    expect(containsText('hair', 'sqlite')).toEqual({
      contains: 'hair',
    });
  });

  it('applies required SQLite pragmas on startup in sqlite mode', async () => {
    delete process.env.DATABASE_URL;
    delete process.env.DB_PROVIDER;
    process.env.SQLITE_PATH = ':memory:';

    const service = new PrismaService();
    const connectSpy = vi
      .spyOn(service, '$connect')
      .mockResolvedValue(undefined);
    const querySpy = vi
      .spyOn(service, '$queryRawUnsafe')
      .mockResolvedValue([]);

    await service.onModuleInit();

    expect(service.provider).toBe('sqlite');
    expect(connectSpy).toHaveBeenCalledTimes(1);
    expect(querySpy.mock.calls.map((call) => call[0])).toEqual([
      'PRAGMA journal_mode=WAL',
      'PRAGMA synchronous=FULL',
      'PRAGMA foreign_keys=ON',
      'PRAGMA busy_timeout=5000',
    ]);
  });

  it('connects without SQLite pragmas when Neon / PostgreSQL DATABASE_URL is primary', async () => {
    process.env.DATABASE_URL =
      'postgresql://user:pass@ep-cool.us-east-2.aws.neon.tech/neondb?sslmode=require';
    delete process.env.DB_PROVIDER;

    const service = new PrismaService();
    const connectSpy = vi
      .spyOn(service, '$connect')
      .mockResolvedValue(undefined);
    const querySpy = vi
      .spyOn(service, '$queryRawUnsafe')
      .mockResolvedValue([]);

    await service.onModuleInit();

    expect(service.provider).toBe('postgresql');
    expect(connectSpy).toHaveBeenCalledTimes(1);
    expect(querySpy).not.toHaveBeenCalled();
  });
});
