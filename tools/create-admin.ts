/**
 * Crea el primer administrador. Uso: DATABASE_URL=… npm run admin:crear -- correo@ejemplo.com "Nombre"
 * La contraseña se pide en pantalla (o llega por LUZU_ADMIN_PASSWORD) y nunca se guarda en texto.
 */
import { createInterface } from "node:readline/promises";
import postgres from "postgres";
import { hashPassword, MIN_PASSWORD } from "../src/services/password.ts";

const [email, name] = process.argv.slice(2);
if (!process.env.DATABASE_URL || !email?.includes("@") || !name) {
  console.error('Uso: DATABASE_URL=… npm run admin:crear -- correo@ejemplo.com "Nombre"');
  process.exit(1);
}
let password = process.env.LUZU_ADMIN_PASSWORD;
if (!password) {
  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  password = await prompt.question(`Contraseña (mínimo ${MIN_PASSWORD} caracteres, se ve al escribir): `);
  prompt.close();
}
if (password.length < MIN_PASSWORD) {
  console.error(`La contraseña necesita al menos ${MIN_PASSWORD} caracteres.`);
  process.exit(1);
}
const hash = await hashPassword(password);
const sql = postgres(process.env.DATABASE_URL, { max: 1, prepare: false });
try {
  await sql.begin(async (tx) => {
    const [profile] = await tx`insert into public.profiles (display_name, role) values (${name}, 'admin') returning id`;
    await tx`insert into private.credentials (user_id, email, password_hash) values (${profile!.id}, ${email.toLowerCase()}, ${hash})`;
  });
  console.log(`Listo: ${email} ya puede ingresar en /admin`);
} finally {
  await sql.end();
}
