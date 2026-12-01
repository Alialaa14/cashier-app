import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaClient, Role } from '@prisma/client';
import { mockDeep, type DeepMockProxy } from 'vitest-mock-extended';
import type { PrismaService } from '../prisma/prisma.service.js';
import { AuthService } from './auth.service.js';
import { JwtTokenService } from './jwt-token.service.js';
import { PasswordService } from './password.service.js';
import { SeedService } from './seed.service.js';

function createConfig(overrides: Record<string, string> = {}): ConfigService {
  const values: Record<string, string> = {
    JWT_SECRET: 'test-jwt-secret-key-at-least-32-chars',
    JWT_EXPIRES_IN: '10h',
    INITIAL_ADMIN_USERNAME: 'admin',
    INITIAL_ADMIN_PASSWORD: 'secret123',
    INITIAL_ADMIN_NAME: 'Shop Admin',
    ...overrides,
  };
  return {
    get: (key: string) => values[key],
  } as unknown as ConfigService;
}

describe('AuthService & SeedService', () => {
  let prisma: DeepMockProxy<PrismaClient>;
  let passwordService: PasswordService;
  let jwtTokenService: JwtTokenService;
  let authService: AuthService;
  let seedService: SeedService;

  beforeEach(() => {
    prisma = mockDeep<PrismaClient>();
    passwordService = new PasswordService();
    jwtTokenService = new JwtTokenService(createConfig());
    authService = new AuthService(
      prisma as unknown as PrismaService,
      passwordService,
      jwtTokenService,
    );
    seedService = new SeedService(
      prisma as unknown as PrismaService,
      passwordService,
      createConfig(),
    );
  });

  it('returns an accessToken and public user without passwordHash on valid login', async () => {
    const passwordHash = await passwordService.hash('secret123');
    prisma.user.findUnique.mockResolvedValue({
      id: 1,
      username: 'admin',
      passwordHash,
      fullName: 'Shop Admin',
      role: Role.ADMIN,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const result = await authService.login('admin', 'secret123');

    expect(result.user).toEqual({
      id: 1,
      username: 'admin',
      fullName: 'Shop Admin',
      role: Role.ADMIN,
      isActive: true,
    });
    expect('passwordHash' in result.user).toBe(false);

    const verified = jwtTokenService.verifyAccessToken(result.accessToken);
    expect(verified.sub).toBe(1);
    expect(verified.username).toBe('admin');
    expect(verified.role).toBe(Role.ADMIN);
  });

  it('throws UnauthorizedException when password is wrong', async () => {
    const passwordHash = await passwordService.hash('secret123');
    prisma.user.findUnique.mockResolvedValue({
      id: 1,
      username: 'admin',
      passwordHash,
      fullName: 'Shop Admin',
      role: Role.ADMIN,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await expect(authService.login('admin', 'wrongpass')).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('throws UnauthorizedException when user does not exist', async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(authService.login('unknown', 'secret123')).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('throws UnauthorizedException when user is inactive', async () => {
    const passwordHash = await passwordService.hash('secret123');
    prisma.user.findUnique.mockResolvedValue({
      id: 2,
      username: 'cashier1',
      passwordHash,
      fullName: 'Cashier One',
      role: Role.EMPLOYEE,
      isActive: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await expect(authService.login('cashier1', 'secret123')).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('seeds initial ADMIN user only when 0 users exist', async () => {
    prisma.user.count.mockResolvedValueOnce(0);
    prisma.user.create.mockResolvedValueOnce({
      id: 1,
      username: 'admin',
      passwordHash: 'hashed',
      fullName: 'Shop Admin',
      role: Role.ADMIN,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const created = await seedService.seedInitialAdmin();
    expect(created).toBe(true);
    expect(prisma.user.create.mock.calls).toHaveLength(1);

    const createCall = prisma.user.create.mock.calls[0]?.[0];
    expect(createCall?.data.username).toBe('admin');
    expect(createCall?.data.role).toBe(Role.ADMIN);
    expect(createCall?.data.isActive).toBe(true);
    expect(createCall?.data.passwordHash).not.toBe('secret123');
    expect(
      await passwordService.verify('secret123', createCall?.data.passwordHash),
    ).toBe(true);
  });

  it('skips seeding when users already exist', async () => {
    prisma.user.count.mockResolvedValueOnce(1);

    const created = await seedService.seedInitialAdmin();
    expect(created).toBe(false);
    expect(prisma.user.create.mock.calls).toHaveLength(0);
  });
});
