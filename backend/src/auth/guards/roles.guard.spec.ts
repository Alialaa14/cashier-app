import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';
import { ROLES_KEY } from '../decorators/roles.decorator.js';
import { RolesGuard } from './roles.guard.js';

function createRolesContext(options: {
  isPublic?: boolean;
  roles?: Role[];
  userRole?: Role;
}): { guard: RolesGuard; context: ExecutionContext } {
  const reflector = {
    getAllAndOverride: (key: string) => {
      if (key === IS_PUBLIC_KEY) return Boolean(options.isPublic);
      if (key === ROLES_KEY) return options.roles;
      return undefined;
    },
  } as unknown as Reflector;

  const request = {
    user: options.userRole
      ? {
          id: 1,
          username: 'user',
          fullName: 'User',
          role: options.userRole,
          isActive: true,
        }
      : undefined,
  };

  const context = {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  } as unknown as ExecutionContext;

  return { guard: new RolesGuard(reflector), context };
}

describe('RolesGuard', () => {
  it('honors @Public()', () => {
    const { guard, context } = createRolesContext({
      isPublic: true,
      roles: [Role.ADMIN],
    });
    expect(guard.canActivate(context)).toBe(true);
  });

  it('allows matching role', () => {
    const { guard, context } = createRolesContext({
      roles: [Role.ADMIN],
      userRole: Role.ADMIN,
    });
    expect(guard.canActivate(context)).toBe(true);
  });

  it('blocks non-matching role with ForbiddenException', () => {
    const { guard, context } = createRolesContext({
      roles: [Role.ADMIN],
      userRole: Role.EMPLOYEE,
    });
    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });

  it('allows any authenticated user when no @Roles metadata is set', () => {
    const { guard, context } = createRolesContext({
      userRole: Role.EMPLOYEE,
    });
    expect(guard.canActivate(context)).toBe(true);
  });
});
