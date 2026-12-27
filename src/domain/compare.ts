import { formatStorage, getModel } from "./iphone-models";
import { DELIVERY_LABEL, formatUsd, productTitle, type PublicProduct } from "./product";

export const MAX_COMPARE = 2;
export type Pair = readonly [PublicProduct, PublicProduct];

interface Criterion {
  /** Pregunta en palabras del cliente, no el nombre técnico. */
  question: string;
  /** Lo que se toca para decir "esto me importa". */
  want: string;
  show: (p: PublicProduct) => string;
  /** Más alto, mejor. */
  value: (p: PublicProduct) => number;
  why: (winner: PublicProduct, loser: PublicProduct) => string;
}

const battery = (p: PublicProduct) => p.batteryPct ?? 100;
const model = (p: PublicProduct) => getModel(p.modelId)!;
const batteryText = (p: PublicProduct) => (p.batteryPct === null ? "Nueva, sin uso" : `${p.batteryPct}%`);

export const CRITERIA = {
  precio: { question: "¿Cuál sale menos?", want: "Gastar menos", show: (p) => formatUsd(p.priceUsd), value: (p) => -Math.round(p.priceUsd), why: (w, l) => `Te ahorrás ${formatUsd(Math.round(l.priceUsd) - Math.round(w.priceUsd))}.` },
  bateria: { question: "¿Cuál tiene la batería en mejor estado?", want: "Batería sana", show: batteryText, value: battery, why: (w, l) => (w.batteryPct === null ? `La batería es nueva; la del otro está al ${l.batteryPct}%.` : `Batería al ${w.batteryPct}%, contra ${l.batteryPct}%.`) },
  fotos: { question: "¿Cuál acerca mejor en las fotos?", want: "Fotos con zoom", show: (p) => (model(p).telephoto ? "Tiene cámara con zoom" : "Sin cámara de zoom"), value: (p) => Number(model(p).telephoto), why: () => "Tiene una cámara aparte para acercar sin perder calidad." },
  pantalla: { question: "¿Cuál es más grande?", want: "Pantalla grande", show: (p) => (model(p).large ? "Tamaño grande" : "Tamaño estándar"), value: (p) => Number(model(p).large), why: () => "Es la versión de pantalla grande." },
  espacio: { question: "¿En cuál entran más fotos y apps?", want: "Más espacio", show: (p) => formatStorage(p.storageGb), value: (p) => p.storageGb, why: (w, l) => `Tiene ${formatStorage(w.storageGb)}, contra ${formatStorage(l.storageGb)}.` },
  moderno: { question: "¿Cuál es el modelo más nuevo?", want: "Que sea moderno", show: (p) => `Salió en ${model(p).year}`, value: (p) => model(p).year, why: (w, l) => `El modelo es de ${model(w).year}; el otro, de ${model(l).year}.` },
  entrega: { question: "¿Cuál te llevás antes?", want: "Tenerlo ya", show: (p) => DELIVERY_LABEL[p.delivery], value: (p) => Number(p.delivery === "inmediata"), why: () => "Es de entrega inmediata y sin seña; el otro es por encargo." },
} as const satisfies Record<string, Criterion>;
export type CriterionId = keyof typeof CRITERIA;
export const CRITERION_IDS = Object.keys(CRITERIA) as CriterionId[];

/** Posición del que gana en ese punto, o null si empatan. */
export function winnerOf(id: CriterionId, [a, b]: Pair): 0 | 1 | null {
  const difference = CRITERIA[id].value(a) - CRITERIA[id].value(b);
  return difference === 0 ? null : difference > 0 ? 0 : 1;
}

const names = (ids: CriterionId[]) => ids.map((id) => CRITERIA[id].want.toLowerCase()).join(", ");

export interface Verdict {
  /** null: ganan en la misma cantidad de puntos. */
  winner: 0 | 1 | null;
  title: string;
  reasons: string[];
  tradeoff: string | null;
}

/** Cuenta quién gana en lo que el cliente marcó. Sin pesos ocultos: se puede verificar mirando la pantalla. */
export function verdict(pair: Pair, wants: readonly CriterionId[]): Verdict | null {
  if (wants.length === 0) return null;
  const won = (side: 0 | 1) => wants.filter((id) => winnerOf(id, pair) === side);
  const [a, b] = [won(0), won(1)];
  const why = (ids: CriterionId[], side: 0 | 1) => ids.map((id) => CRITERIA[id].why(pair[side], pair[side ? 0 : 1]));
  if (a.length === b.length) {
    return {
      winner: null,
      title: a.length === 0 ? "En eso son iguales" : "Están empatados",
      reasons: a.length === 0 ? ["Marcá otra cosa que te importe o elegí por precio."] : ([0, 1] as const).map((s) => `${productTitle(pair[s])}: ${why(won(s), s).join(" ")}`),
      tradeoff: null,
    };
  }
  const winner = a.length > b.length ? 0 : 1;
  const lost = won(winner ? 0 : 1);
  const tied = wants.filter((id) => winnerOf(id, pair) === null);
  return {
    winner,
    title: `Te conviene el ${productTitle(pair[winner])}`,
    reasons: why(won(winner), winner),
    tradeoff: [
      lost.length > 0 && `En lo que marcaste, el otro gana en: ${names(lost)}.`,
      tied.length > 0 && `Empatan en: ${names(tied)}.`,
    ].filter(Boolean).join(" ") || null,
  };
}
