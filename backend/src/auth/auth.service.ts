import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { toPublicUser, type LoginResponse } from './auth.types.js';
import { JwtTokenService } from './jwt-token.service.js';
import { PasswordService } from './password.service.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
    private readonly jwtTokenService: JwtTokenService,
  ) {}

  async login(username: string, password: string): Promise<LoginResponse> {
    const normalizedUsername = username.trim();
    const user = await this.prisma.user.findUnique({
      where: { username: normalizedUsername },
    });

    const passwordMatches = await this.passwordService.verify(
      password,
      user?.passwordHash,
    );

    if (!user || !passwordMatches || !user.isActive) {
      throw new UnauthorizedException('اسم المستخدم أو كلمة المرور غير صحيحة');
    }

    const publicUser = toPublicUser(user);
    const accessToken = this.jwtTokenService.signAccessToken(publicUser);

    return {
      accessToken,
      user: publicUser,
    };
  }
}
