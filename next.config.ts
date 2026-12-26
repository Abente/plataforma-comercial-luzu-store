import type { NextConfig } from "next";

const dev = process.env.NODE_ENV === "development";

// Páginas prerenderizadas: no admiten nonce por solicitud, de ahí 'unsafe-inline' en scripts.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self'${dev ? " ws:" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  // Los tests compilan dos variantes en paralelo sin pisar el build normal.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  typescript: { tsconfigPath: process.env.NEXT_DIST_DIR ? "tsconfig.e2e.json" : "tsconfig.json" },
  poweredByHeader: false,
  // Tope para servir una página guardada mientras se regenera: evita mostrar stock vencido tras horas sin visitas.
  expireTime: 600,
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  images: { formats: ["image/avif", "image/webp"] },
  turbopack: {
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
  // Enlaces cortos para los llamados de Instagram: CANJE, LISTA y BATERÍA.
  async redirects() {
    const go = (source: string, path: string, campaign: string) => ({
      source, destination: `${path}utm_source=instagram&utm_campaign=${campaign}`, permanent: false,
    });
    return [go("/canje", "/plan-canje?", "canje"), go("/lista", "/equipos?", "lista"), go("/bateria", "/servicio-tecnico?falla=bateria&", "bateria")];
  },
  async headers() {
    return [
      // Carpeta con versión en el nombre: su contenido nunca cambia.
      { source: "/img/desarme/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
      // Enlaces privados: ni se indexan ni viajan como referencia a otros sitios.
      ...["/turno/:path*", "/reparacion/:path*", "/admin/:path*"].map((source) => ({
        source, headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }, { key: "Referrer-Policy", value: "no-referrer" }],
      })),
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
        ],
      },
    ];
  },
};

export default nextConfig;
