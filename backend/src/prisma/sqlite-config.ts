import { mkdirSync } from 'node:fs';
import path from 'node:path';

export interface ResolvedSqliteConfig {
  filePath: string | null;
  url: string;
}

/**
 * Resolve the SQLite file path and connection URL with `connection_limit=1`.
 * Prefers SQLITE_PATH when provided, falling back to DATABASE_URL.
 */
export function resolveSqliteConfig(options: {
  sqlitePath?: string;
  databaseUrl?: string;
  cwd?: string;
}): ResolvedSqliteConfig {
  const cwd = options.cwd ?? process.cwd();
  const rawSqlitePath = options.sqlitePath?.trim();

  if (rawSqlitePath) {
    if (rawSqlitePath === ':memory:') {
      return { filePath: null, url: 'file::memory:?connection_limit=1' };
    }
    const resolved = path.isAbsolute(rawSqlitePath)
      ? rawSqlitePath
      : path.resolve(cwd, rawSqlitePath);
    const normalized = resolved.replace(/\\/g, '/');
    return {
      filePath: resolved,
      url: `file:${normalized}?connection_limit=1`,
    };
  }

  const rawUrl = options.databaseUrl?.trim() || 'file:./data/cashier.db';
  if (!rawUrl.startsWith('file:')) {
    throw new Error('DATABASE_URL must be a SQLite file: URL');
  }

  const [withoutQuery, query = ''] = rawUrl.slice('file:'.length).split('?');
  if (withoutQuery === ':memory:') {
    return { filePath: null, url: ensureConnectionLimit(rawUrl) };
  }

  const resolved = path.isAbsolute(withoutQuery)
    ? withoutQuery
    : path.resolve(path.join(cwd, 'prisma'), withoutQuery);
  const normalized = resolved.replace(/\\/g, '/');
  const params = new URLSearchParams(query);
  params.set('connection_limit', '1');

  return {
    filePath: resolved,
    url: `file:${normalized}?${params.toString()}`,
  };
}

function ensureConnectionLimit(url: string): string {
  const [base, query = ''] = url.split('?');
  const params = new URLSearchParams(query);
  params.set('connection_limit', '1');
  return `${base}?${params.toString()}`;
}

/**
 * Create the parent directory for the SQLite file (and its -wal / -shm files)
 * when it does not already exist.
 */
export function ensureSqliteDirectory(filePath: string | null): void {
  if (!filePath) return;
  mkdirSync(path.dirname(filePath), { recursive: true });
}
