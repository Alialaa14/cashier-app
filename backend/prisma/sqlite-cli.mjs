import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const envPath = path.resolve(process.cwd(), '.env');
if (existsSync(envPath) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(envPath);
}

const rawSqlitePath = process.env.SQLITE_PATH?.trim();
const rawDatabaseUrl = process.env.DATABASE_URL?.trim();

let sqliteUrl;
if (rawSqlitePath) {
  if (rawSqlitePath === ':memory:') {
    sqliteUrl = 'file::memory:?connection_limit=1';
  } else {
    const resolved = path.isAbsolute(rawSqlitePath)
      ? rawSqlitePath
      : path.resolve(process.cwd(), rawSqlitePath);
    mkdirSync(path.dirname(resolved), { recursive: true });
    sqliteUrl = `file:${resolved.replace(/\\/g, '/')}?connection_limit=1`;
  }
} else if (rawDatabaseUrl?.startsWith('file:')) {
  sqliteUrl = rawDatabaseUrl;
} else {
  const resolved = path.resolve(process.cwd(), './data/cashier.db');
  mkdirSync(path.dirname(resolved), { recursive: true });
  sqliteUrl = `file:${resolved.replace(/\\/g, '/')}?connection_limit=1`;
}

const args = process.argv.slice(2);
if (args.length === 0) {
  console.error('Usage: node prisma/sqlite-cli.mjs <prisma subcommand...>');
  process.exit(1);
}

execFileSync(
  'npx',
  ['prisma', ...args, '--schema', 'prisma/sqlite/schema.prisma'],
  {
    stdio: 'inherit',
    shell: true,
    env: {
      ...process.env,
      DATABASE_URL: sqliteUrl,
    },
  },
);
