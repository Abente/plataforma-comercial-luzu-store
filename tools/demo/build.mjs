/**
 * Arma la demo navegable en dist-demo/. Uso: npm run build:demo
 * Reutiliza el CSS del build de Next, así se ve igual que el sitio.
 */
import { build } from "esbuild";
import sharp from "sharp";
import { cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "../..");
const out = path.join(root, "dist-demo");
const shim = (name) => path.join(import.meta.dirname, "shims", name);
const aliases = {
  "next/link": shim("link.tsx"),
  "next/image": shim("image.tsx"),
  "next/navigation": shim("navigation.tsx"),
  "server-only": shim("empty.ts"),
  "node:crypto": shim("crypto.ts"),
  "@/components/ui/json-ld": shim("json-ld.tsx"),
  "@/repositories/db": shim("no-server.ts"),
  "./db": shim("no-server.ts"),
  "./client-origin": shim("no-server.ts"),
};

const statics = path.join(root, ".next/static");
const files = (await readdir(statics, { recursive: true })).filter((f) => f.endsWith(".css"));
if (files.length === 0) throw new Error("Falta el CSS: corré antes npm run build");
let css = (await Promise.all(files.map((f) => readFile(path.join(statics, f), "utf8")))).join("\n");
const font = (await readFile(path.join(root, "src/fonts/host-grotesk-latin-wght-normal.woff2"))).toString("base64");
css = css.replace(/url\([^)]*\.woff2[^)]*\)/g, `url(data:font/woff2;base64,${font})`);
const fontClass = /\.([\w-]+_variable)/.exec(css)?.[1];
if (!fontClass) throw new Error("No se encontró la clase de la tipografía en el CSS de Next");

await rm(out, { recursive: true, force: true });
await mkdir(out);
await build({
  entryPoints: [path.join(import.meta.dirname, "main.tsx")],
  outfile: path.join(out, "app.js"),
  bundle: true, format: "esm", target: "es2022", minify: true, jsx: "automatic", legalComments: "none",
  tsconfig: path.join(root, "tsconfig.json"),
  define: {
    "process.env.NODE_ENV": '"production"',
    "process.env": JSON.stringify({ APP_ENV: "preview", INVENTORY_SOURCE: "demo", ASSET_BASE: "." }),
  },
  // Con plugin y no con "alias": json-ld se importa por la ruta "@/", que resuelve tsconfig.
  plugins: [{
    name: "sin-servidor",
    setup: (b) => {
      // Next convierte la importación de una imagen en { src, width, height }.
      b.onLoad({ filter: /\.webp$/ }, async ({ path: file }) => {
        const { width, height } = await sharp(file).metadata();
        const src = `/${path.relative(path.join(root, "public"), file)}`;
        return { contents: JSON.stringify({ src, width, height }), loader: "json" };
      });
      b.onResolve({ filter: /^(next\/|server-only$|node:crypto$|@\/components\/ui\/json-ld$|(@\/repositories|\.)\/db$|\.\/client-origin$)/ }, ({ path: p }) =>
      aliases[p] ? { path: aliases[p] } : { errors: [{ text: `La demo no contempla ${p}` }] });
    },
  }],
});
await writeFile(path.join(out, "styles.css"), css);
await cp(path.join(root, "public/img"), path.join(out, "img"), { recursive: true });
await writeFile(path.join(out, "index.html"), `<!DOCTYPE html>
<html lang="es-AR" class="${fontClass}">
<head>
<meta charset="utf-8">
<title>Luzu Store: demo de la web</title>
<meta name="claude:search" content="Demo navegable del sitio de Luzu Store, un comercio de iPhone. Se recorre el catálogo con filtros, las fichas, el plan canje, el servicio técnico y el asesor de compra. Diseño verde y blanco. Los equipos y precios son ficticios.">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<link rel="stylesheet" href="styles.css">
</head>
<body><div id="app" class="flex min-h-dvh flex-col"><p style="padding:2rem">Cargando la demo…</p></div>
<script type="module" src="app.js"></script>
</body>
</html>
`);
console.log(`Demo lista en ${path.relative(process.cwd(), out)}`);
