import "server-only";
import { scoreCandidate, type Candidate, type Score } from "@/domain/opportunity";
import { profitOf, suggestPrice, type PricePolicy } from "@/domain/pricing";
import type { Condition } from "@/domain/product";
import { overallConfidence, parseCsv, parseTable, parseText, toTsv, type ParsedList, type ParseOptions } from "@/domain/supplier-list";
import { costReferences, importItems, listCriteria, listOffers, priceRules, pricePolicy, supplySettings, supplySignals, type ImportRow, type ItemRow, type OfferRow } from "@/repositories/supply";
import type { Tx } from "@/repositories/db";

/** Interpreta el original guardado: sirve para la primera carga y para volver a leerlo con otro perfil. */
export const interpret = (source: ImportRow["source"], raw: string, options: ParseOptions): ParsedList =>
  source === "csv" || source === "xlsx" ? parseTable(parseCsv(raw), options) : parseText(raw, options);

const problem = (message: string) => Object.assign(new Error(message), { code: "P0001" });
const cellText = (v: unknown) => (v === null || v === undefined ? "" : v instanceof Date ? v.toISOString().slice(0, 10) : String(v));

/** El archivo se lee como datos: ni fórmulas ni macros se ejecutan. */
export async function readListFile(file: File): Promise<{ source: ImportRow["source"]; text: string; bytes: Buffer }> {
  const bytes = Buffer.from(await file.arrayBuffer());
  const extension = file.name.toLowerCase().split(".").pop();
  if (extension === "xlsx") {
    const { readSheet } = await import("read-excel-file/node");
    try {
      return { source: "xlsx", text: toTsv((await readSheet(bytes)).slice(0, 3000).map((row) => row.slice(0, 40).map(cellText))), bytes };
    } catch {
      throw problem("no pudimos leer ese Excel: guardalo de nuevo como .xlsx o copiá y pegá las filas");
    }
  }
  if (extension !== "csv" && extension !== "txt") throw problem("por ahora se aceptan archivos .xlsx, .csv y .txt");
  // Excel en Windows suele guardar CSV en Latin-1.
  let text: string;
  try { text = new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch { text = new TextDecoder("windows-1252").decode(bytes); }
  if (text.includes("\0")) throw problem("ese archivo no es un texto que podamos leer");
  return { source: extension, text, bytes };
}

export interface Valued { suggested: number | null; price: number | null; profit: number | null; marginPct: number | null; belowMin: boolean; score: Score }
type Subject = { id: string; supplierId: string; offerId: string | null; modelId: string | null; storageGb: number | null; condition: Condition | null; batteryPct: number | null; color: string | null; costUsd: number | null; repairs: string | null; price: (suggested: number | null) => number | null };

async function evaluate(tx: Tx, subjects: Subject[]): Promise<{ values: Map<string, Valued>; policy: PricePolicy }> {
  const settings = await supplySettings(tx);
  const policy = pricePolicy(settings, await priceRules(tx));
  const [references, signals] = [await costReferences(tx), await supplySignals(tx)];
  const criteria = await listCriteria(tx);
  const priced = subjects.map((s) => {
    const suggested = s.costUsd === null ? null : (suggestPrice(policy, { modelId: s.modelId, condition: s.condition, supplierId: s.supplierId, costUsd: s.costUsd })?.price ?? null);
    const price = s.price(suggested);
    const result = price === null || s.costUsd === null ? { profit: null, marginPct: null, belowMin: false } : profitOf(policy, s.costUsd, price);
    return { s, suggested, price, ...result };
  });
  const candidates: Candidate[] = priced.map(({ s, marginPct }) => ({ id: s.id, supplierId: s.supplierId, offerId: s.offerId, modelId: s.modelId, storageGb: s.storageGb, condition: s.condition, batteryPct: s.batteryPct, color: s.color, costUsd: s.costUsd, repairs: s.repairs, marginPct }));
  return { policy, values: new Map(priced.map(({ s, ...p }, i) => [s.id, { suggested: p.suggested, price: p.price, profit: p.profit, marginPct: p.marginPct, belowMin: p.belowMin, score: scoreCandidate(candidates[i]!, candidates, references, signals, settings.weights, criteria) }])) };
}

export type ReviewItem = ItemRow & Valued & { trust: number };
/** Filas de una lista con precio, ganancia, puntuación y confianza. El precio elegido a mano manda; si el costo no cambió, se respeta el publicado. */
export async function reviewItems(tx: Tx, list: ImportRow): Promise<{ items: ReviewItem[]; policy: PricePolicy }> {
  const rows = await importItems(tx, list.id);
  const { values, policy } = await evaluate(tx, rows.map((r) => ({
    id: String(r.id), supplierId: list.supplier_id, offerId: r.match_offer_id, modelId: r.model_id, storageGb: r.storage_gb, condition: r.condition, batteryPct: r.battery_pct, color: r.color, costUsd: r.cost_usd, repairs: r.repairs,
    price: (suggested) => r.price_usd ?? (r.match_kind === "misma" && r.old_cost === r.cost_usd ? (r.published_price ?? suggested) : (suggested ?? (r.match_kind === "misma" ? r.published_price : null))),
  })));
  return { policy, items: rows.map((r) => ({ ...r, ...values.get(String(r.id))!, trust: overallConfidence(r, r.reviewed) })) };
}

export type ReviewOffer = OfferRow & Valued;
export async function reviewOffers(tx: Tx): Promise<ReviewOffer[]> {
  const rows = await listOffers(tx);
  const { values } = await evaluate(tx, rows.map((r) => ({
    id: r.id, supplierId: r.supplier_id, offerId: r.id, modelId: r.model_id, storageGb: r.storage_gb, condition: r.condition, batteryPct: r.battery_pct, color: r.color, costUsd: r.cost_usd, repairs: r.repairs, price: (suggested) => r.price_usd ?? suggested,
  })));
  return rows.map((r) => ({ ...r, ...values.get(r.id)! }));
}
/** Desde qué puntaje se lo llama oportunidad, y con cuántos datos como mínimo. */
export const isOpportunity = (s: Score): boolean => s.score !== null && s.score >= 60 && s.coverage >= 40;
