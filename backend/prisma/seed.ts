import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';

const require = createRequire(import.meta.url);

function isPostgresUrl(url: string): boolean {
  return /^postgres(ql)?:\/\//i.test(url.trim());
}

function resolveSeedClient(): PrismaClient {
  const dbProvider = process.env.DB_PROVIDER?.trim().toLowerCase();
  const databaseUrl = process.env.DATABASE_URL?.trim();
  const sqlitePath = process.env.SQLITE_PATH?.trim();

  const usePostgres =
    dbProvider === 'postgresql' ||
    dbProvider === 'postgres' ||
    dbProvider === 'neon' ||
    (!dbProvider && Boolean(databaseUrl && isPostgresUrl(databaseUrl)));

  if (usePostgres) {
    return new PrismaClient();
  }

  let sqliteUrl: string;
  if (sqlitePath) {
    if (sqlitePath === ':memory:') {
      sqliteUrl = 'file::memory:?connection_limit=1';
    } else {
      const resolved = path.isAbsolute(sqlitePath)
        ? sqlitePath
        : path.resolve(process.cwd(), sqlitePath);
      mkdirSync(path.dirname(resolved), { recursive: true });
      sqliteUrl = `file:${resolved.replace(/\\/g, '/')}?connection_limit=1`;
    }
  } else if (databaseUrl?.startsWith('file:')) {
    sqliteUrl = databaseUrl;
  } else {
    const resolved = path.resolve(process.cwd(), './data/cashier.db');
    mkdirSync(path.dirname(resolved), { recursive: true });
    sqliteUrl = `file:${resolved.replace(/\\/g, '/')}?connection_limit=1`;
  }

  const { PrismaClient: SqlitePrismaClient } = require('.prisma/sqlite-client') as {
    PrismaClient: new (options?: {
      datasources?: { db?: { url?: string } };
    }) => PrismaClient;
  };
  return new SqlitePrismaClient({
    datasources: { db: { url: sqliteUrl } },
  });
}

const prisma = resolveSeedClient();

async function main(): Promise<void> {
  const existingUsers = await prisma.user.count();
  if (existingUsers > 0) {
    console.log(`Seed skipped: ${existingUsers} user(s) already exist.`);
    return;
  }

  const username = (process.env.INITIAL_ADMIN_USERNAME ?? 'admin').trim();
  const password = process.env.INITIAL_ADMIN_PASSWORD ?? 'secret123';
  const fullName = (process.env.INITIAL_ADMIN_NAME ?? 'Shop Admin').trim();

  if (!username || !password) {
    throw new Error(
      'INITIAL_ADMIN_USERNAME and INITIAL_ADMIN_PASSWORD must be non-empty',
    );
  }

  const passwordHash = await bcrypt.hash(password, 10);

  await prisma.user.create({
    data: {
      username,
      passwordHash,
      fullName: fullName || 'Shop Admin',
      role: Role.ADMIN,
      isActive: true,
    },
  });

  console.log(`Seeded initial ADMIN user "${username}".`);
}

main()
  .catch((error: unknown) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
