import crypto from "node:crypto";
import { config } from "./config.js";

// 密码：scrypt 加盐哈希，存 salt:hash（十六进制）
export function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 64);
  return `${salt.toString("hex")}:${hash.toString("hex")}`;
}

export function verifyPassword(password, stored) {
  if (typeof stored !== "string" || !stored.includes(":")) return false;
  const [saltHex, hashHex] = stored.split(":");
  try {
    const salt = Buffer.from(saltHex, "hex");
    const expected = Buffer.from(hashHex, "hex");
    const actual = crypto.scryptSync(password, salt, expected.length);
    return (
      actual.length === expected.length &&
      crypto.timingSafeEqual(actual, expected)
    );
  } catch {
    return false;
  }
}

// 会话：payload = base64url(userId.exp) + "." + HMAC-SHA256 签名
const SESSION_MAX_AGE = 7 * 24 * 60 * 60 * 1000; // 7 天

function b64url(input) {
  return Buffer.from(input).toString("base64url");
}

function sign(payload) {
  return crypto
    .createHmac("sha256", config.sessionSecret)
    .update(payload)
    .digest("base64url");
}

export function createSession(userId) {
  const exp = Date.now() + SESSION_MAX_AGE;
  const payload = b64url(`${userId}.${exp}`);
  return `${payload}.${sign(payload)}`;
}

export function parseSession(token) {
  if (typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, signature] = parts;
  const expected = sign(payload);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  let decoded;
  try {
    decoded = Buffer.from(payload, "base64url").toString("utf8");
  } catch {
    return null;
  }
  const [idStr, expStr] = decoded.split(".");
  const id = Number(idStr);
  const exp = Number(expStr);
  if (!Number.isInteger(id) || !Number.isFinite(exp) || Date.now() > exp) {
    return null;
  }
  return id;
}

export const COOKIE_NAME = "ideavault_session";
export const sessionMaxAge = SESSION_MAX_AGE;

export function parseCookies(header) {
  const result = {};
  if (typeof header !== "string") return result;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx < 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) result[key] = decodeURIComponent(val);
  }
  return result;
}
