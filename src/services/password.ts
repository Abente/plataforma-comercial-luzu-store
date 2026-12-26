import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";

const OPTIONS = { N: 16384, r: 8, p: 5 } satisfies ScryptOptions;
const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((resolve, reject) => scrypt(password.normalize(), salt, 32, OPTIONS, (e, key) => (e ? reject(e) : resolve(key))));

export const MIN_PASSWORD = 12;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString("base64")}$${(await derive(password, salt)).toString("base64")}`;
}

/** Sin usuario se calcula igual contra un valor fijo: el tiempo de respuesta no revela qué correos existen. */
const DUMMY = `scrypt$${Buffer.alloc(16).toString("base64")}$${Buffer.alloc(32).toString("base64")}`;

export async function verifyPassword(password: string, stored: string | undefined): Promise<boolean> {
  const [, salt = "", key = ""] = (stored ?? DUMMY).split("$");
  const equal = timingSafeEqual(await derive(password, Buffer.from(salt, "base64")), Buffer.from(key, "base64"));
  return equal && stored !== undefined;
}
