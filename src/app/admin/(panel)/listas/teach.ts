interface Example { model_id: string | null; condition: string | null; battery_pct: number | null; storage_gb: number | null; cost_usd: number | null }
/** Abre «Mi criterio» con los datos de este equipo ya puestos, para explicar a partir de un caso real. */
export const teachHref = (x: Example): string => {
  const q = new URLSearchParams();
  for (const [key, value] of Object.entries({ modelo: x.model_id, condicion: x.condition, bateria: x.battery_pct, capacidad: x.storage_gb, costo: x.cost_usd })) if (value !== null) q.set(key, String(value));
  return `/admin/listas/criterio?${q}`;
};
