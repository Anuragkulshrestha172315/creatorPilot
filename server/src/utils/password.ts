import bcrypt from 'bcryptjs';

const SALT_ROUNDS = 12;

/** Hashes a password when creating or changing a user's password. */
export const hashPassword = (password: string): Promise<string> =>
  bcrypt.hash(password, SALT_ROUNDS);

/** Compares a candidate password with a stored bcrypt hash. */
export const comparePassword = (password: string, passwordHash: string): Promise<boolean> =>
  bcrypt.compare(password, passwordHash);
