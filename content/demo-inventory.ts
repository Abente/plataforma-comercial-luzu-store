/**
 * DATOS FICTICIOS. Equipos, precios y garantías inventados para desarrollar y probar.
 * src/config/env.ts impide usarlos en producción.
 */
const WARRANTY = "Garantía de ejemplo (dato ficticio)";

interface Seed {
  n: number;
  modelId: string;
  name: string;
  gb: number;
  color: string;
  image: string;
  usd: number;
  battery?: number;
  cosmetic?: string;
  repairs?: string;
  featured?: boolean;
  order?: boolean;
  status?: string;
  staleHours?: number;
}

const seeds: Seed[] = [
  { n: 1, modelId: "iphone-16-pro", name: "iPhone 16 Pro", gb: 256, color: "Titanio blanco", image: "iphone-16-pro", usd: 1111, order: true, featured: true },
  { n: 2, modelId: "iphone-15", name: "iPhone 15", gb: 128, color: "Azul", image: "iphone-15", usd: 555, battery: 91, cosmetic: "Como nuevo", featured: true },
  { n: 3, modelId: "iphone-14-pro", name: "iPhone 14 Pro", gb: 256, color: "Violeta oscuro", image: "iphone-14-pro", usd: 666, battery: 87, cosmetic: "Detalles leves en el marco", featured: true },
  { n: 4, modelId: "iphone-13-pro", name: "iPhone 13 Pro", gb: 128, color: "Verde alpino", image: "iphone-13-pro", usd: 333, battery: 84, cosmetic: "Detalles leves en el marco", repairs: "Batería reemplazada" },
  { n: 5, modelId: "iphone-16", name: "iPhone 16", gb: 256, color: "Ultramarino", image: "iphone-16", usd: 888, order: true, featured: true },
  { n: 6, modelId: "iphone-15-pro-max", name: "iPhone 15 Pro Max", gb: 512, color: "Titanio natural", image: "iphone-15-pro-max", usd: 999, battery: 95, cosmetic: "Como nuevo", order: true },
  { n: 7, modelId: "iphone-16-plus", name: "iPhone 16 Plus", gb: 128, color: "Negro", image: "iphone-16-plus", usd: 777, battery: 98, cosmetic: "Marcas de uso en la tapa", order: true },
  // Casos que NUNCA deben verse en la web pública:
  { n: 90, modelId: "iphone-15-pro", name: "Vendido", gb: 256, color: "Negro", image: "iphone-14-pro", usd: 700, battery: 90, status: "vendido", featured: true },
  { n: 91, modelId: "iphone-14", name: "Reservado", gb: 128, color: "Azul", image: "iphone-15", usd: 444, battery: 88, status: "reservado", featured: true },
  { n: 92, modelId: "iphone-12", name: "Sin confirmar", gb: 64, color: "Blanco", image: "iphone-15", usd: 222, battery: 80, staleHours: 24 * 90, featured: true },
];

export function demoInventory(now = new Date()): unknown[] {
  return seeds.map((s) => ({
    id: `demo-${s.n}`,
    sku: `DEMO-${String(s.n).padStart(3, "0")}`,
    slug: `${s.modelId}-${s.gb}gb-demo-${s.n}`,
    modelId: s.modelId,
    storageGb: s.gb,
    color: s.color,
    condition: s.battery ? "usado" : "nuevo",
    batteryPct: s.battery ?? null,
    cosmetic: s.cosmetic ?? null,
    repairHistory: s.repairs ?? null,
    priceUsd: s.usd,
    warranty: WARRANTY,
    description: null,
    photos: [{ src: `/img/demo/${s.image}.webp`, alt: `${s.name} ${s.color.toLowerCase()}, foto de referencia` }],
    delivery: s.order ? "por-encargo" : "inmediata",
    status: s.status ?? "disponible",
    published: true,
    featured: s.featured ?? false,
    createdAt: new Date(now.getTime() - s.n * 86_400_000).toISOString(),
    confirmedAt: new Date(now.getTime() - (s.staleHours ?? 1) * 3_600_000).toISOString(),
  }));
}
