/** Una celda que empieza como fórmula puede ejecutarse al abrir la planilla: se neutraliza con un apóstrofo. */
function cell(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return String(value);
  const text = value instanceof Date ? value.toISOString() : String(value);
  return `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;
}
export const toCsv = (header: string[], rows: unknown[][]): string =>
  // La marca inicial hace que Excel lea bien los acentos.
  `\uFEFF${[header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n")}\r\n`;
