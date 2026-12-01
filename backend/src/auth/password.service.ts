import { Injectable } from '@nestjs/common';
import bcrypt from 'bcryptjs';

const SALT_ROUNDS = 10;
// Precomputed valid bcrypt hash used so unknown-username logins still pay compare cost.
const DUMMY_BCRYPT_HASH =
  '$2b$10$CwTycUXWue0Thq9StjUM0uJ8hO5f9Z8w4aK0h0X4rR5f4sY8kC9O2';

@Injectable()
export class PasswordService {
  async hash(plain: string): Promise<string> {
    return bcrypt.hash(plain, SALT_ROUNDS);
  }

  async verify(plain: string, passwordHash?: string | null): Promise<boolean> {
    if (!passwordHash) {
      await bcrypt.compare(plain, DUMMY_BCRYPT_HASH);
      return false;
    }
    return bcrypt.compare(plain, passwordHash);
  }
}
