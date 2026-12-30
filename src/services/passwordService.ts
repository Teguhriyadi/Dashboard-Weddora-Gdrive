/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const PASSWORD_HASH_PREFIX = 'sha256$';

const bytesToHex = (bytes: Uint8Array): string => {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
};

/**
 * Constant-time string comparison to reduce timing leaks
 */
const timingSafeEqual = (a: string, b: string): boolean => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
};

/**
 * Compute lowercase hex SHA-256 digest using Web Crypto API
 */
const sha256Hex = async (input: string): Promise<string> => {
  const encoder = new TextEncoder();
  const data = encoder.encode(input);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return bytesToHex(new Uint8Array(hashBuffer));
};

/**
 * Generate a random hex salt for password hashing
 */
export const generateSalt = (byteLength = 8): string => {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
};

/**
 * Check if a stored password string uses our salted SHA-256 format:
 * sha256$<salt>$<64-char-hex-digest>
 */
export const isHashedPassword = (value?: string): boolean => {
  if (!value || !value.startsWith(PASSWORD_HASH_PREFIX)) return false;
  const parts = value.split('$');
  return parts.length === 3 && parts[1].length > 0 && /^[a-f0-9]{64}$/i.test(parts[2]);
};

/**
 * Check if a stored password string is a raw 64-character SHA-256 hex digest
 */
export const isRawSha256Hex = (value?: string): boolean => {
  if (!value) return false;
  return /^[a-f0-9]{64}$/i.test(value.trim());
};

/**
 * Hash a plaintext password with SHA-256 and a per-password salt.
 * Produces identical output to Google Apps Script's hashPassword() helper:
 *   sha256$<salt>$<hex(SHA-256(salt + ":" + plainPassword))>
 */
export const hashPassword = async (plainPassword: string, customSalt?: string): Promise<string> => {
  const salt = customSalt || generateSalt(8);
  const digest = await sha256Hex(`${salt}:${plainPassword}`);
  return `${PASSWORD_HASH_PREFIX}${salt}$${digest}`;
};

/**
 * Verify a plaintext password against a stored password hash.
 * Supports:
 * 1. Salted SHA-256 format (sha256$<salt>$<hex>) - primary format
 * 2. Unsalted raw 64-char SHA-256 hex digest - compatibility format
 */
export const verifyPassword = async (
  inputPassword: string,
  storedPasswordOrHash?: string
): Promise<boolean> => {
  if (!inputPassword || !storedPasswordOrHash) return false;
  const stored = storedPasswordOrHash.trim();

  if (isHashedPassword(stored)) {
    const [, salt, expectedDigest] = stored.split('$');
    const actualDigest = await sha256Hex(`${salt}:${inputPassword}`);
    return timingSafeEqual(actualDigest.toLowerCase(), expectedDigest.toLowerCase());
  }

  if (isRawSha256Hex(stored)) {
    const actualDigest = await sha256Hex(inputPassword);
    return timingSafeEqual(actualDigest.toLowerCase(), stored.toLowerCase());
  }

  // Fallback for legacy unhashed rows typed manually in a spreadsheet before sync normalization
  return timingSafeEqual(inputPassword, stored);
};
