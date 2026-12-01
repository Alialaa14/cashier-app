import {
  Inject,
  Injectable,
  Logger,
  OnApplicationBootstrap,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { PasswordService } from './password.service.js';

@Injectable()
export class SeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger(SeedService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
    @Optional() @Inject(ConfigService) private readonly configService?: ConfigService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.seedInitialAdmin();
  }

  async seedInitialAdmin(): Promise<boolean> {
    const userCount = await this.prisma.user.count();
    if (userCount > 0) {
      return false;
    }

    const username = (
      this.configService?.get<string>('INITIAL_ADMIN_USERNAME') ??
      process.env.INITIAL_ADMIN_USERNAME ??
      ''
    ).trim();
    const password =
      this.configService?.get<string>('INITIAL_ADMIN_PASSWORD') ??
      process.env.INITIAL_ADMIN_PASSWORD ??
      '';
    const fullName = (
      this.configService?.get<string>('INITIAL_ADMIN_NAME') ??
      process.env.INITIAL_ADMIN_NAME ??
      'Shop Admin'
    ).trim();

    if (!username || !password) {
      throw new Error(
        'INITIAL_ADMIN_USERNAME and INITIAL_ADMIN_PASSWORD must be configured when no users exist',
      );
    }

    const passwordHash = await this.passwordService.hash(password);

    try {
      await this.prisma.user.create({
        data: {
          username,
          passwordHash,
          fullName: fullName || 'Shop Admin',
          role: Role.ADMIN,
          isActive: true,
        },
      });
      this.logger.log(`Seeded initial ADMIN user "${username}"`);
      return true;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        return false;
      }
      throw error;
    }
  }
}
