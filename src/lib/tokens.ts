import { createHash, randomBytes, randomUUID } from "node:crypto";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function newId(): string {
  return randomUUID();
}

export function makeCode(): string {
  const bytes = randomBytes(6);
  return [...bytes].map((byte) => ALPHABET[byte % ALPHABET.length]).join("");
}

export function makeToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
