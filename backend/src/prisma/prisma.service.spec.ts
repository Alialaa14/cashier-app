import path from 'node:path';
import { vi } from 'vitest';
import { PrismaService } from './prisma.service.js';
import { resolveSqliteConfig } from './sqlite-config.js';

describe('PrismaService & SQLite config', () => {
  it('resolves SQLITE_PATH with connection_limit=1', () => {
    const resolved = resolveSqliteConfig({
      sqlitePath: './data/cashier.db',
      cwd: 'C:\\shop',
    });

    expect(resolved.filePath).toBe(path.resolve('C:\\shop', './data/cashier.db'));
    expect(resolved.url).toContain('connection_limit=1');
    expect(resolved.url.startsWith('file:')).toBe(true);
  });

  it('applies required SQLite pragmas on startup', async () => {
    const service = new PrismaService();
    const connectSpy = vi
      .spyOn(service, '$connect')
      .mockResolvedValue(undefined);
    const querySpy = vi
      .spyOn(service, '$queryRawUnsafe')
      .mockResolvedValue([]);

    await service.onModuleInit();

    expect(connectSpy).toHaveBeenCalledTimes(1);
    expect(querySpy.mock.calls.map((call) => call[0])).toEqual([
      'PRAGMA journal_mode=WAL',
      'PRAGMA synchronous=FULL',
      'PRAGMA foreign_keys=ON',
      'PRAGMA busy_timeout=5000',
    ]);
  });
});
