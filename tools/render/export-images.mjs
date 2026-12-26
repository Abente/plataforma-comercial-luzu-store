// Convierte los PNG de phones.py en los recursos del sitio.
// Uso: node tools/render/export-images.mjs <carpeta-con-png>
import sharp from "sharp";

const dir = process.argv[2];
const out = "public/img";
const trim = (name) => sharp(`${dir}/f-${name}.png`).trim({ threshold: 1 });
const webp = { quality: 86, alphaQuality: 92 };

for (const [src, dest] of [["hero", "hero"], ["trade", "canje"], ["service", "servicio"]]) {
  await trim(src).webp(webp).toFile(`${out}/${dest}.webp`);
}
for (const name of ["negro-triple", "blanco-dual", "verde-dual", "azul-dual", "natural-triple"]) {
  await trim(name).webp(webp).toFile(`${out}/demo/${name}.webp`);
}
// Imagen para compartir en redes (1200×630).
const phones = await trim("hero").resize({ height: 760 }).toBuffer({ resolveWithObject: true });
const visible = await sharp(phones.data).extract({ left: 0, top: 0, width: phones.info.width, height: 590 }).toBuffer();
await sharp({ create: { width: 1200, height: 630, channels: 3, background: "#10271e" } })
  .composite([{ input: visible, left: 1200 - phones.info.width - 60, top: 40 }, { input: Buffer.from(
    `<svg width="1200" height="630"><g fill="#fff" font-family="sans-serif" font-weight="600"><text x="64" y="250" font-size="66">Tu próximo</text><text x="64" y="328" font-size="66">iPhone</text><text x="64" y="406" font-size="66">empieza acá.</text><text x="64" y="540" font-size="30" font-weight="400" opacity=".85">Luzu Store</text></g></svg>`) }])
  .jpeg({ quality: 86 }).toFile("src/app/opengraph-image.jpg");
