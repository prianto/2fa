// totp.js - RFC 6238 TOTP (SHA-1, 6 digits, 30 s), same as Authy / Google Authenticator
import { createHmac, timingSafeEqual } from "node:crypto";

export const PERIOD = 30; // seconds
const DIGITS = 6;

function hotp(secret, counter) {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const hash = createHmac("sha1", secret).update(msg).digest();
  const offset = hash[hash.length - 1] & 0x0f;
  const num = (hash.readUInt32BE(offset) & 0x7fffffff) % 10 ** DIGITS;
  return String(num).padStart(DIGITS, "0");
}

const stepAt = (ms) => Math.floor(ms / 1000 / PERIOD);

export function currentCode(secret, now = Date.now()) {
  const step = stepAt(now);
  const remaining = PERIOD - (Math.floor(now / 1000) % PERIOD);
  return { code: hotp(secret, step), remaining, period: PERIOD };
}

// Accepts the current code and one step either side (clock drift / slow typing).
// Returns the matching step, or null.
export function verifyCode(secret, code, window = 1, now = Date.now()) {
  if (typeof code !== "string" || !/^\d{6}$/.test(code)) return null;
  const step = stepAt(now);
  for (let i = -window; i <= window; i++) {
    const expected = hotp(secret, step + i);
    if (timingSafeEqual(Buffer.from(expected), Buffer.from(code))) return step + i;
  }
  return null;
}
