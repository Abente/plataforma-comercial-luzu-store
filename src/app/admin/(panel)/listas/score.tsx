import { uncertainty, type Score } from "@/domain/opportunity";

/** Puntaje con sus motivos y, siempre, qué tan completo es el dato. */
export function ScoreNote({ score: s }: { score: Score }) {
  return (
    <div className="mt-1.5 text-sm">
      <p><strong className="font-semibold text-ink">{s.score === null ? "Sin puntaje: faltan datos" : `Puntaje ${s.score}/100`}</strong>{s.score !== null && `, incertidumbre ${uncertainty(s.coverage)}`}</p>
      {s.reasons.length > 0 && <ul className="list-disc pl-5 marker:text-leaf">{s.reasons.map((r) => <li key={r}>{r}.</li>)}</ul>}
    </div>
  );
}
