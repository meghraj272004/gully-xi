import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import type { CookieOptions } from 'express';
import { env, isProduction } from './env.js';

export const AUTH_COOKIE_NAME = 'gully_xi_token';
const SALT_ROUNDS = 10;

export type JwtUserPayload = {
  sub: string;
  email: string;
  role: 'admin' | 'viewer';
};

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export async function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  return bcrypt.compare(password, passwordHash);
}

export function signAuthToken(payload: JwtUserPayload): string {
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

export function verifyAuthToken(token: string): JwtUserPayload {
  const decoded = jwt.verify(token, env.JWT_SECRET);
  if (
    typeof decoded !== 'object' ||
    decoded === null ||
    typeof decoded.sub !== 'string' ||
    typeof decoded.email !== 'string' ||
    (decoded.role !== 'admin' && decoded.role !== 'viewer')
  ) {
    throw new Error('Invalid token payload');
  }
  return {
    sub: decoded.sub,
    email: decoded.email,
    role: decoded.role,
  };
}

export function authCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: isProduction,
    // Cross-site frontends (e.g. Vercel -> Render) need SameSite=None over HTTPS in prod
    sameSite: isProduction ? 'none' : 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  };
}
