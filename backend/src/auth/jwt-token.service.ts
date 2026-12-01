import { Inject, Injectable, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Role } from '@prisma/client';
import jwt from 'jsonwebtoken';
import type { JwtTokenPayload, PublicUser } from './auth.types.js';

@Injectable()
export class JwtTokenService {
  private readonly secret: string;
  private readonly expiresIn: string;

  constructor(@Optional() @Inject(ConfigService) configService?: ConfigService) {
    const secret =
      configService?.get<string>('JWT_SECRET') ?? process.env.JWT_SECRET;
    if (!secret || secret.trim().length < 16) {
      throw new Error(
        'JWT_SECRET must be configured and at least 16 characters long',
      );
    }
    this.secret = secret;
    this.expiresIn =
      configService?.get<string>('JWT_EXPIRES_IN') ??
      process.env.JWT_EXPIRES_IN ??
      '10h';
  }

  signAccessToken(user: Pick<PublicUser, 'id' | 'username' | 'role'>): string {
    return jwt.sign(
      {
        sub: user.id,
        username: user.username,
        role: user.role,
      },
      this.secret,
      {
        algorithm: 'HS256',
        expiresIn: this.expiresIn as jwt.SignOptions['expiresIn'],
      },
    );
  }

  verifyAccessToken(token: string): JwtTokenPayload {
    const decoded = jwt.verify(token, this.secret, {
      algorithms: ['HS256'],
    });

    if (typeof decoded !== 'object' || decoded === null) {
      throw new Error('Invalid token payload');
    }

    const record = decoded as Record<string, unknown>;
    const sub =
      typeof record.sub === 'number'
        ? record.sub
        : typeof record.sub === 'string'
          ? Number(record.sub)
          : NaN;

    if (!Number.isInteger(sub) || sub <= 0) {
      throw new Error('Invalid token subject');
    }

    if (record.role !== Role.ADMIN && record.role !== Role.EMPLOYEE) {
      throw new Error('Invalid token role');
    }

    if (typeof record.username !== 'string' || !record.username) {
      throw new Error('Invalid token username');
    }

    return {
      sub,
      username: record.username,
      role: record.role,
      iat: typeof record.iat === 'number' ? record.iat : undefined,
      exp: typeof record.exp === 'number' ? record.exp : undefined,
    };
  }
}
