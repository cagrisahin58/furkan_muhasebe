import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { authenticator } from "otplib";
import { nanoid } from "nanoid";

export async function hashPassword(password: string): Promise<string> {
  if (password.length < 10) {
    throw new Error("Parola en az 10 karakter olmalidir.");
  }
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function hashRecoveryCode(code: string): Promise<string> {
  return bcrypt.hash(code, 10);
}

export async function verifyRecoveryCode(code: string, hashes: string[]): Promise<number> {
  for (const [index, hash] of hashes.entries()) {
    if (await bcrypt.compare(code, hash)) return index;
  }
  return -1;
}

export function createMfaSecret(email: string): { secret: string; otpauth: string } {
  const secret = authenticator.generateSecret();
  return {
    secret,
    otpauth: authenticator.keyuri(email, "Furkan Muhasebe", secret)
  };
}

export function verifyTotp(token: string, secret: string): boolean {
  return authenticator.verify({ token, secret });
}

export function generateRecoveryCodes(): string[] {
  return Array.from({ length: 8 }, () => `${nanoid(5)}-${nanoid(5)}`.toUpperCase());
}

export interface SessionPayload {
  sid: string;
  uid: string;
  exp: number;
}

export function signSession(payload: SessionPayload, secret: string): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifySession(token: string, secret: string): SessionPayload | null {
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = crypto.createHmac("sha256", secret).update(body).digest("base64url");
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as SessionPayload;
  if (payload.exp < Date.now()) return null;
  return payload;
}

export function sessionSecret(): string {
  const secret = process.env.SESSION_SECRET ?? "dev-session-secret-change-before-production";
  if (process.env.NODE_ENV === "production" && secret.includes("change")) {
    throw new Error("SESSION_SECRET production icin guvenli degil.");
  }
  return secret;
}
