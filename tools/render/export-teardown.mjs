// Convierte los cuadros de teardown.py en la secuencia que usa el sitio.
// Uso: node tools/render/export-teardown.mjs <carpeta con escritorio/ y celular/>
import { mkdir, readdir } from "node:fs/promises";
import sharp from "sharp";

const dir = process.argv[2];
const out = "public/img/desarme/v1"; // Debe coincidir con BASE en src/components/teardown/config.ts

/** Funde a blanco el borde inferior, donde la sombra del piso quedaría cortada. */
const fade = (width, height) =>
  Buffer.from(`<svg width="${width}" height="${height}"><defs><linearGradient id="f" x2="0" y2="1">
    <stop offset=".93" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient>
    <linearGradient id="l"><stop offset="0" stop-color="#fff"/><stop offset=".04" stop-color="#fff" stop-opacity="0"/>
    <stop offset=".89" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient></defs>
    <rect width="100%" height="100%" fill="url(#f)"/><rect y="50%" width="100%" height="50%" fill="url(#l)"/></svg>`);

async function frame(layout, file) {
  const flat = sharp(`${dir}/${layout}/${file}`).flatten({ background: "#fff" });
  const { width, height } = await sharp(`${dir}/${layout}/${file}`).metadata();
  const image = layout === "escritorio" ? sharp(await flat.composite([{ input: fade(width, height) }]).png().toBuffer()) : flat;
  // Lleva a blanco puro el gris casi invisible del piso: el fondo se une con el de la página.
  await image.linear(1.02, 0).webp({ quality: 72, effort: 6, smartSubsample: true }).toFile(`${out}/${layout}/${file.replace(".png", ".webp")}`);
}

for (const layout of ["escritorio", "celular"]) {
  await mkdir(`${out}/${layout}`, { recursive: true });
  const files = (await readdir(`${dir}/${layout}`)).filter((f) => f.endsWith(".png"));
  for (let i = 0; i < files.length; i += 4) await Promise.all(files.slice(i, i + 4).map((f) => frame(layout, f)));
  console.log(layout, files.length);
}
