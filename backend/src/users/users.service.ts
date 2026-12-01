import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { toPublicUser, type PublicUser } from '../auth/auth.types.js';
import { PasswordService } from '../auth/password.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  CreateUserDto,
  UpdateSelfDto,
  UpdateUserDto,
} from './dto/user.dto.js';

const PUBLIC_USER_SELECT = {
  id: true,
  username: true,
  fullName: true,
  role: true,
  isActive: true,
} satisfies Prisma.UserSelect;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
  ) {}

  async findAll(): Promise<PublicUser[]> {
    return this.prisma.user.findMany({
      select: PUBLIC_USER_SELECT,
      orderBy: { id: 'asc' },
    });
  }

  async findOne(id: number): Promise<PublicUser> {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: PUBLIC_USER_SELECT,
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async create(dto: CreateUserDto): Promise<PublicUser> {
    const passwordHash = await this.passwordService.hash(dto.password);

    try {
      return await this.prisma.user.create({
        data: {
          username: dto.username,
          passwordHash,
          fullName: dto.fullName,
          role: dto.role,
          isActive: true,
        },
        select: PUBLIC_USER_SELECT,
      });
    } catch (error) {
      if (this.isUniqueConstraintError(error)) {
        throw new ConflictException('That username is already in use');
      }
      throw error;
    }
  }

  async updateSelf(actorId: number, dto: UpdateSelfDto): Promise<PublicUser> {
    const existing = await this.prisma.user.findUnique({
      where: { id: actorId },
    });
    if (!existing || !existing.isActive) {
      throw new UnauthorizedException('Unauthorized');
    }

    if (dto.currentPassword !== undefined) {
      const valid = await this.passwordService.verify(
        dto.currentPassword,
        existing.passwordHash,
      );
      if (!valid) {
        throw new UnauthorizedException('Current password is incorrect');
      }
    }

    const data: Prisma.UserUpdateInput = {};
    if (dto.username !== undefined) data.username = dto.username;
    if (dto.fullName !== undefined) data.fullName = dto.fullName;
    if (dto.password !== undefined) {
      data.passwordHash = await this.passwordService.hash(dto.password);
    }

    if (Object.keys(data).length === 0) {
      return toPublicUser(existing);
    }

    try {
      return await this.prisma.user.update({
        where: { id: actorId },
        data,
        select: PUBLIC_USER_SELECT,
      });
    } catch (error) {
      if (this.isUniqueConstraintError(error)) {
        throw new ConflictException('That username is already in use');
      }
      throw error;
    }
  }

  async update(id: number, dto: UpdateUserDto): Promise<PublicUser> {
    const passwordHash =
      dto.password !== undefined
        ? await this.passwordService.hash(dto.password)
        : undefined;

    try {
      return await this.prisma.$transaction(async (tx) => {
        const existing = await tx.user.findUnique({
          where: { id },
        });
        if (!existing) {
          throw new NotFoundException('User not found');
        }

        const nextRole = dto.role ?? existing.role;
        const nextIsActive = dto.isActive ?? existing.isActive;
        const stopsBeingActiveAdmin =
          existing.role === Role.ADMIN &&
          existing.isActive &&
          (nextRole !== Role.ADMIN || !nextIsActive);

        if (stopsBeingActiveAdmin) {
          const remainingAdmins = await tx.user.count({
            where: {
              role: Role.ADMIN,
              isActive: true,
              id: { not: id },
            },
          });
          if (remainingAdmins === 0) {
            throw new ConflictException(
              'The shop needs at least one active admin',
            );
          }
        }

        const data: Prisma.UserUpdateInput = {};
        if (dto.username !== undefined) data.username = dto.username;
        if (dto.fullName !== undefined) data.fullName = dto.fullName;
        if (dto.role !== undefined) data.role = dto.role;
        if (dto.isActive !== undefined) data.isActive = dto.isActive;
        if (passwordHash !== undefined) data.passwordHash = passwordHash;

        if (Object.keys(data).length === 0) {
          return toPublicUser(existing);
        }

        return tx.user.update({
          where: { id },
          data,
          select: PUBLIC_USER_SELECT,
        });
      });
    } catch (error) {
      if (this.isUniqueConstraintError(error)) {
        throw new ConflictException('That username is already in use');
      }
      throw error;
    }
  }

  async remove(actorId: number, id: number): Promise<{ ok: true }> {
    if (actorId === id) {
      throw new ConflictException('You cannot delete your own account');
    }

    try {
      await this.prisma.$transaction(async (tx) => {
        const existing = await tx.user.findUnique({
          where: { id },
          include: {
            _count: {
              select: {
                receipts: true,
                receiptPrints: true,
                expenses: true,
              },
            },
          },
        });

        if (!existing) {
          throw new NotFoundException('User not found');
        }

        if (existing.role === Role.ADMIN && existing.isActive) {
          const remainingAdmins = await tx.user.count({
            where: {
              role: Role.ADMIN,
              isActive: true,
              id: { not: id },
            },
          });
          if (remainingAdmins === 0) {
            throw new ConflictException(
              'The shop needs at least one active admin',
            );
          }
        }

        const hasHistory =
          existing._count.receipts > 0 ||
          existing._count.receiptPrints > 0 ||
          existing._count.expenses > 0;
        if (hasHistory) {
          throw new ConflictException(
            'This person has receipts. Disable the account instead of deleting it.',
          );
        }

        await tx.user.delete({ where: { id } });
      });

      return { ok: true };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2003'
      ) {
        throw new ConflictException(
          'This person has receipts. Disable the account instead of deleting it.',
        );
      }
      throw error;
    }
  }

  private isUniqueConstraintError(error: unknown): boolean {
    return (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    );
  }
}
