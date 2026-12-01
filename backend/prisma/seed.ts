import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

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
