import { createHash, randomBytes } from "node:crypto";

const SHARE_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function generateSecretToken(): string {
  return randomBytes(32).toString("base64url");
}

export function generateShareCode(): string {
  const bytes = randomBytes(8);
  return Array.from(bytes, (value) => SHARE_CODE_ALPHABET[value % SHARE_CODE_ALPHABET.length]).join(
    "",
  );
}

export function hashSecret(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function normalizeShareCode(value: string): string {
  return value
    .trim()
    .toUpperCase()
    .replaceAll(/[^A-Z0-9]/g, "");
}
