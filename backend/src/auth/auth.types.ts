import { Role } from '@prisma/client';

export interface PublicUser {
  id: number;
  username: string;
  fullName: string;
  role: Role;
  isActive: boolean;
}

export interface JwtTokenPayload {
  sub: number;
  username: string;
  role: Role;
  iat?: number;
  exp?: number;
}

export interface LoginResponse {
  accessToken: string;
  user: PublicUser;
}

export function toPublicUser(user: {
  id: number;
  username: string;
  fullName: string;
  role: Role;
  isActive: boolean;
}): PublicUser {
  return {
    id: user.id,
    username: user.username,
    fullName: user.fullName,
    role: user.role,
    isActive: user.isActive,
  };
}
