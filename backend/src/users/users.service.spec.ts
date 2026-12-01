import {
  ConflictException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma, PrismaClient, Role } from '@prisma/client';
import { mockDeep, type DeepMockProxy } from 'vitest-mock-extended';
import { PasswordService } from '../auth/password.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { UsersService } from './users.service.js';

function uniqueViolation(): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: '6.19.3',
  });
}

describe('UsersService', () => {
  let prisma: DeepMockProxy<PrismaClient>;
  let passwordService: PasswordService;
  let service: UsersService;

  beforeEach(() => {
    prisma = mockDeep<PrismaClient>();
    prisma.$transaction.mockImplementation(async (callback: any) =>
      callback(prisma),
    );
    passwordService = new PasswordService();
    service = new UsersService(
      prisma as unknown as PrismaService,
      passwordService,
    );
  });

  it('creates an employee or admin with hashed password and no passwordHash returned', async () => {
    prisma.user.create.mockResolvedValue({
      id: 2,
      username: 'barber1',
      fullName: 'Barber One',
      role: Role.EMPLOYEE,
      isActive: true,
    } as never);

    const created = await service.create({
      username: 'barber1',
      password: 'password123',
      fullName: 'Barber One',
      role: Role.EMPLOYEE,
    });

    expect(created).toEqual({
      id: 2,
      username: 'barber1',
      fullName: 'Barber One',
      role: Role.EMPLOYEE,
      isActive: true,
    });
    const callData = prisma.user.create.mock.calls[0]?.[0]?.data;
    expect(callData?.passwordHash).not.toBe('password123');
    expect(
      await passwordService.verify('password123', callData?.passwordHash),
    ).toBe(true);
  });

  it('throws ConflictException on duplicate username', async () => {
    prisma.user.create.mockRejectedValue(uniqueViolation());

    await expect(
      service.create({
        username: 'admin',
        password: 'password123',
        fullName: 'Duplicate',
        role: Role.EMPLOYEE,
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('allows any user to update own credentials and verifies currentPassword when supplied', async () => {
    const oldHash = await passwordService.hash('oldpass1');
    prisma.user.findUnique.mockResolvedValue({
      id: 2,
      username: 'barber1',
      passwordHash: oldHash,
      fullName: 'Barber One',
      role: Role.EMPLOYEE,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await expect(
      service.updateSelf(2, {
        currentPassword: 'wrong',
        password: 'newpass1',
      }),
    ).rejects.toThrow(UnauthorizedException);

    prisma.user.update.mockResolvedValue({
      id: 2,
      username: 'barber1-new',
      fullName: 'Barber Updated',
      role: Role.EMPLOYEE,
      isActive: true,
    } as never);

    const updated = await service.updateSelf(2, {
      currentPassword: 'oldpass1',
      username: 'barber1-new',
      fullName: 'Barber Updated',
      password: 'newpass1',
    });

    expect(updated.username).toBe('barber1-new');
    const updateData = prisma.user.update.mock.calls[0]?.[0]?.data;
    expect(
      await passwordService.verify(
        'newpass1',
        updateData?.passwordHash as string,
      ),
    ).toBe(true);
  });

  it('blocks demoting or disabling the last active admin', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 1,
      username: 'admin',
      passwordHash: 'hash',
      fullName: 'Admin',
      role: Role.ADMIN,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    prisma.user.count.mockResolvedValue(0);

    await expect(
      service.update(1, { role: Role.EMPLOYEE }),
    ).rejects.toThrow(ConflictException);
    await expect(
      service.update(1, { isActive: false }),
    ).rejects.toThrow(ConflictException);
  });

  it('allows admin to update another user credentials including password', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 2,
      username: 'barber1',
      passwordHash: 'oldhash',
      fullName: 'Barber One',
      role: Role.EMPLOYEE,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    prisma.user.update.mockResolvedValue({
      id: 2,
      username: 'barber2',
      fullName: 'Barber Two',
      role: Role.ADMIN,
      isActive: true,
    } as never);

    const result = await service.update(2, {
      username: 'barber2',
      fullName: 'Barber Two',
      password: 'resetPassword1',
      role: Role.ADMIN,
    });

    expect(result.role).toBe(Role.ADMIN);
    const updateData = prisma.user.update.mock.calls[0]?.[0]?.data;
    expect(
      await passwordService.verify(
        'resetPassword1',
        updateData?.passwordHash as string,
      ),
    ).toBe(true);
  });

  it('blocks self-deletion, last-admin deletion, and deleting users with receipts', async () => {
    await expect(service.remove(1, 1)).rejects.toThrow(ConflictException);

    prisma.user.findUnique.mockResolvedValueOnce({
      id: 2,
      role: Role.ADMIN,
      isActive: true,
      _count: { receipts: 0, receiptPrints: 0, expenses: 0 },
    } as never);
    prisma.user.count.mockResolvedValueOnce(0);
    await expect(service.remove(1, 2)).rejects.toThrow(ConflictException);

    prisma.user.findUnique.mockResolvedValueOnce({
      id: 3,
      role: Role.EMPLOYEE,
      isActive: true,
      _count: { receipts: 2, receiptPrints: 0, expenses: 0 },
    } as never);
    await expect(service.remove(1, 3)).rejects.toThrow(ConflictException);
  });

  it('deletes a user without records cleanly and throws NotFoundException when missing', async () => {
    prisma.user.findUnique.mockResolvedValueOnce(null);
    await expect(service.remove(1, 999)).rejects.toThrow(NotFoundException);

    prisma.user.findUnique.mockResolvedValueOnce({
      id: 4,
      role: Role.EMPLOYEE,
      isActive: true,
      _count: { receipts: 0, receiptPrints: 0, expenses: 0 },
    } as never);
    prisma.user.delete.mockResolvedValueOnce({ id: 4 } as never);

    await expect(service.remove(1, 4)).resolves.toEqual({ ok: true });
    expect(prisma.user.delete.mock.calls).toHaveLength(1);
  });
});
