import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { PrismaClient, Role } from '@prisma/client';
import { mockDeep, type DeepMockProxy } from 'vitest-mock-extended';
import type { PrismaService } from '../../prisma/prisma.service.js';
import { JwtTokenService } from '../jwt-token.service.js';
import { JwtAuthGuard, type AuthenticatedRequest } from './jwt-auth.guard.js';

function createContext(
  authorization?: string,
  isPublic = false,
): { context: ExecutionContext; request: AuthenticatedRequest; reflector: Reflector } {
  const request = {
    headers: authorization ? { authorization } : {},
  } as AuthenticatedRequest;

  const reflector = {
    getAllAndOverride: () => isPublic,
  } as unknown as Reflector;

  const context = {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  } as unknown as ExecutionContext;

  return { context, request, reflector };
}

describe('JwtAuthGuard', () => {
  let prisma: DeepMockProxy<PrismaClient>;
  let jwtTokenService: JwtTokenService;

  beforeEach(() => {
    prisma = mockDeep<PrismaClient>();
    const config = {
      get: (key: string) =>
        key === 'JWT_SECRET'
          ? 'test-jwt-secret-key-at-least-32-chars'
          : '10h',
    } as unknown as ConfigService;
    jwtTokenService = new JwtTokenService(config);
  });

  it('allows @Public() routes without a token', async () => {
    const { context, reflector } = createContext(undefined, true);
    const guard = new JwtAuthGuard(
      reflector,
      jwtTokenService,
      prisma as unknown as PrismaService,
    );

    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  it('rejects requests without a Bearer token', async () => {
    const { context, reflector } = createContext(undefined, false);
    const guard = new JwtAuthGuard(
      reflector,
      jwtTokenService,
      prisma as unknown as PrismaService,
    );

    await expect(guard.canActivate(context)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('attaches active user to request on valid token', async () => {
    const token = jwtTokenService.signAccessToken({
      id: 1,
      username: 'admin',
      role: Role.ADMIN,
    });
    prisma.user.findUnique.mockResolvedValue({
      id: 1,
      username: 'admin',
      fullName: 'Shop Admin',
      role: Role.ADMIN,
      isActive: true,
    } as never);

    const { context, request, reflector } = createContext(`Bearer ${token}`, false);
    const guard = new JwtAuthGuard(
      reflector,
      jwtTokenService,
      prisma as unknown as PrismaService,
    );

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.user).toEqual({
      id: 1,
      username: 'admin',
      fullName: 'Shop Admin',
      role: Role.ADMIN,
      isActive: true,
    });
  });

  it('rejects valid token if user is inactive or missing', async () => {
    const token = jwtTokenService.signAccessToken({
      id: 2,
      username: 'disabled',
      role: Role.EMPLOYEE,
    });
    prisma.user.findUnique.mockResolvedValue({
      id: 2,
      username: 'disabled',
      fullName: 'Disabled User',
      role: Role.EMPLOYEE,
      isActive: false,
    } as never);

    const { context, reflector } = createContext(`Bearer ${token}`, false);
    const guard = new JwtAuthGuard(
      reflector,
      jwtTokenService,
      prisma as unknown as PrismaService,
    );

    await expect(guard.canActivate(context)).rejects.toThrow(
      UnauthorizedException,
    );
  });
});
