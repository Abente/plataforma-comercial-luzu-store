/** Secuencia de desarme. Los cuadros salen de tools/render/teardown.py. */
export const FRAME_COUNT = 100;
export const LAST_FRAME = FRAME_COUNT - 1;

/** La carpeta lleva versión porque se guarda en caché para siempre: si se vuelve a renderizar, subir el número. */
const BASE = `${process.env.ASSET_BASE ?? ""}/img/desarme/v1`;

export type Layout = "escritorio" | "celular";
export const WIDE = "(min-width: 64rem)";
/** Igual que la variante `desarme:` de globals.css, sin `scripting`: si esto corre, hay JavaScript. */
export const ANIMATED = "(prefers-reduced-motion: no-preference) and (min-height: 32rem)";

export const frameUrl = (layout: Layout, frame: number) => `${BASE}/${layout}/${String(frame).padStart(3, "0")}.webp`;

/** Tramos del scroll: equipo quieto al empezar, desarme, y equipo desarmado con etiquetas al final. */
const HOLD_START = 0.03;
const HOLD_END = 0.86;
export const frameAt = (progress: number) =>
  Math.round(Math.min(1, Math.max(0, (progress - HOLD_START) / (HOLD_END - HOLD_START))) * LAST_FRAME);

export const STAGES = [
  { from: 0, title: "Así llega", text: "Bajá para desarmarlo pieza por pieza." },
  { from: 5, title: "Pantalla y marco", text: "Con la pantalla afuera se ve si un golpe llegó más adentro." },
  { from: 34, title: "Batería y placa lógica", text: "Una da la energía, la otra la reparte. Por eso no toda falla de carga es la batería." },
  { from: 61, title: "Cámaras, sensores y conectores", text: "Piezas chicas, cada una con su propio cable." },
  { from: 97, title: "Cada pieza, a la vista", text: "Por eso primero revisamos el equipo y después confirmamos el presupuesto." },
] as const;

export const stageAt = (frame: number) => STAGES.findLastIndex((s) => frame >= s.from);

/** Orden de descarga de grueso a fino: enseguida se puede recorrer todo, y después gana suavidad. */
export function loadOrder(step = 1): number[] {
  const order = new Set([0, LAST_FRAME]);
  for (let gap = 16; gap >= step; gap = gap > 1 ? Math.floor(gap / 2) : 0) {
    for (let i = 0; i < FRAME_COUNT; i += gap) order.add(i);
    if (gap === 1) break;
  }
  return [...order];
}
