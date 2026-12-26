/**
 * Conocimiento permanente sobre modelos: hechos de producto, nunca precios ni stock.
 * Sirve para adaptar formularios, filtros y el asesor. Si un modelo no está acá,
 * los formularios ofrecen "Otro modelo".
 */
export type Biometrics = "face-id" | "touch-id";

export interface IphoneModel {
  id: string;
  name: string;
  /** Etiqueta de generación usada en los filtros del catálogo. */
  generation: string;
  year: number;
  storagesGb: readonly number[];
  biometrics: Biometrics;
  /** Tiene cámara trasera teleobjetivo dedicada. */
  telephoto: boolean;
  /** Variante de tamaño grande (Plus / Max), con la batería más grande de su generación. */
  large: boolean;
}

const m = (
  id: string,
  name: string,
  generation: string,
  year: number,
  storagesGb: number[],
  flags: { touch?: boolean; tele?: boolean; large?: boolean } = {},
): IphoneModel => ({
  id,
  name,
  generation,
  year,
  storagesGb,
  biometrics: flags.touch ? "touch-id" : "face-id",
  telephoto: flags.tele ?? false,
  large: flags.large ?? false,
});

const PRO = { tele: true };
const PRO_MAX = { tele: true, large: true };
const PLUS = { large: true };

/** Del más nuevo al más antiguo: es el orden en que se muestran. */
export const IPHONE_MODELS: readonly IphoneModel[] = [
  m("iphone-18-pro-max", "iPhone 18 Pro Max", "iPhone 18", 2026, [256, 512, 1024, 2048], PRO_MAX),
  m("iphone-18-pro", "iPhone 18 Pro", "iPhone 18", 2026, [256, 512, 1024, 2048], PRO),
  m("iphone-17e", "iPhone 17e", "iPhone 17", 2026, [256, 512]),
  m("iphone-17-pro-max", "iPhone 17 Pro Max", "iPhone 17", 2025, [256, 512, 1024, 2048], PRO_MAX),
  m("iphone-17-pro", "iPhone 17 Pro", "iPhone 17", 2025, [256, 512, 1024], PRO),
  m("iphone-air", "iPhone Air", "iPhone 17", 2025, [256, 512, 1024]),
  m("iphone-17", "iPhone 17", "iPhone 17", 2025, [256, 512]),
  m("iphone-16e", "iPhone 16e", "iPhone 16", 2025, [128, 256, 512]),
  m("iphone-16-pro-max", "iPhone 16 Pro Max", "iPhone 16", 2024, [256, 512, 1024], PRO_MAX),
  m("iphone-16-pro", "iPhone 16 Pro", "iPhone 16", 2024, [128, 256, 512, 1024], PRO),
  m("iphone-16-plus", "iPhone 16 Plus", "iPhone 16", 2024, [128, 256, 512], PLUS),
  m("iphone-16", "iPhone 16", "iPhone 16", 2024, [128, 256, 512]),
  m("iphone-15-pro-max", "iPhone 15 Pro Max", "iPhone 15", 2023, [256, 512, 1024], PRO_MAX),
  m("iphone-15-pro", "iPhone 15 Pro", "iPhone 15", 2023, [128, 256, 512, 1024], PRO),
  m("iphone-15-plus", "iPhone 15 Plus", "iPhone 15", 2023, [128, 256, 512], PLUS),
  m("iphone-15", "iPhone 15", "iPhone 15", 2023, [128, 256, 512]),
  m("iphone-14-pro-max", "iPhone 14 Pro Max", "iPhone 14", 2022, [128, 256, 512, 1024], PRO_MAX),
  m("iphone-14-pro", "iPhone 14 Pro", "iPhone 14", 2022, [128, 256, 512, 1024], PRO),
  m("iphone-14-plus", "iPhone 14 Plus", "iPhone 14", 2022, [128, 256, 512], PLUS),
  m("iphone-14", "iPhone 14", "iPhone 14", 2022, [128, 256, 512]),
  m("iphone-se-3", "iPhone SE (3.ª gen.)", "iPhone SE", 2022, [64, 128, 256], { touch: true }),
  m("iphone-13-pro-max", "iPhone 13 Pro Max", "iPhone 13", 2021, [128, 256, 512, 1024], PRO_MAX),
  m("iphone-13-pro", "iPhone 13 Pro", "iPhone 13", 2021, [128, 256, 512, 1024], PRO),
  m("iphone-13", "iPhone 13", "iPhone 13", 2021, [128, 256, 512]),
  m("iphone-13-mini", "iPhone 13 mini", "iPhone 13", 2021, [128, 256, 512]),
  m("iphone-12-pro-max", "iPhone 12 Pro Max", "iPhone 12", 2020, [128, 256, 512], PRO_MAX),
  m("iphone-12-pro", "iPhone 12 Pro", "iPhone 12", 2020, [128, 256, 512], PRO),
  m("iphone-12", "iPhone 12", "iPhone 12", 2020, [64, 128, 256]),
  m("iphone-12-mini", "iPhone 12 mini", "iPhone 12", 2020, [64, 128, 256]),
  m("iphone-se-2", "iPhone SE (2.ª gen.)", "iPhone SE", 2020, [64, 128, 256], { touch: true }),
  m("iphone-11-pro-max", "iPhone 11 Pro Max", "iPhone 11", 2019, [64, 256, 512], PRO_MAX),
  m("iphone-11-pro", "iPhone 11 Pro", "iPhone 11", 2019, [64, 256, 512], PRO),
  m("iphone-11", "iPhone 11", "iPhone 11", 2019, [64, 128, 256]),
];

/** Valor de formulario para equipos fuera de la lista. */
export const OTHER_MODEL = "otro";

const BY_ID = new Map(IPHONE_MODELS.map((model) => [model.id, model]));

export function getModel(id: string | undefined): IphoneModel | undefined {
  return id ? BY_ID.get(id) : undefined;
}

export function formatStorage(gb: number): string {
  return gb >= 1024 ? `${gb / 1024} TB` : `${gb} GB`;
}

export function modelsByGeneration(): { generation: string; models: IphoneModel[] }[] {
  const groups = new Map<string, IphoneModel[]>();
  for (const model of IPHONE_MODELS) {
    groups.set(model.generation, [...(groups.get(model.generation) ?? []), model]);
  }
  return [...groups].map(([generation, models]) => ({ generation, models }));
}
