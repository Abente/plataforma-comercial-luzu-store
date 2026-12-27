import { addDays, isDay, weekdayOf } from "./dates";
import * as z from "./zod";
import { getModel, OTHER_MODEL } from "./iphone-models";

/** Esquemas compartidos por cliente y servidor. El servidor siempre vuelve a validar. */

const requiredChoice = "Elegí una opción";
const text = (max: number) => z.string().trim().max(max, `Máximo ${max} caracteres`);

const modelFields = {
  modelId: z
    .string()
    .min(1, "Elegí tu modelo")
    .refine((id) => id === OTHER_MODEL || getModel(id) !== undefined, "Elegí un modelo de la lista"),
  otherModel: text(60),
};

const phoneDigits = (v: string) => v.replace(/\D/g, "").length;
export const phoneSchema = text(25).refine((v) => phoneDigits(v) >= 10 && phoneDigits(v) <= 13, "Escribí el celular con código de área, por ejemplo 11 2345 6789");
/** Se acepta con @ o pegado como enlace; se guarda solo el usuario. */
export const instagramSchema = text(80)
  .transform((v) => v.replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, "").replace(/^@/, "").replace(/[/?].*$/, ""))
  .refine((v) => v === "" || /^[A-Za-z0-9._]{1,30}$/.test(v), "Revisá el usuario: solo letras, números, puntos y guiones bajos");

const contactFields = {
  name: text(60).min(2, "Decinos tu nombre"),
  phone: z.union([z.literal(""), phoneSchema]),
  instagram: instagramSchema,
};

/**
 * Zod saltea los refinamientos de un objeto si algún campo ya falló. En un formulario
 * por pasos los campos siguientes siempre están incompletos, así que las reglas
 * condicionales tienen que correr igual para mostrar el error en su paso.
 */
const rule = (path: string, message: string) => ({ path: [path], message, when: () => true });

const otherModelNamed = (d: { modelId?: string; otherModel?: string }) =>
  d.modelId !== OTHER_MODEL || (d.otherModel ?? "").trim().length >= 2;

// ---------- Plan canje ----------

export const COSMETIC = ["como-nuevo", "detalles-leves", "marcas-visibles", "golpes-o-roturas"] as const;
export const COSMETIC_LABEL: Record<(typeof COSMETIC)[number], string> = {
  "como-nuevo": "Como nuevo",
  "detalles-leves": "Detalles leves",
  "marcas-visibles": "Marcas visibles",
  "golpes-o-roturas": "Golpes o roturas",
};

/**
 * Al cliente no se le pide que califique su equipo: responde qué se ve en cada parte
 * y el estado sale de ahí. Cada respuesta usa la misma escala, de mejor a peor.
 */
export const MARKS = ["nada", "leves", "visibles", "roto"] as const;
type Mark = (typeof MARKS)[number];
export const MARK_QUESTIONS = {
  screenMarks: {
    label: "¿La pantalla tiene rayas?", hint: "Mirala apagada y con buena luz.", short: "Rayas en la pantalla",
    options: { nada: "Ninguna", leves: "Se ven solo a contraluz", visibles: "Se ven a simple vista", roto: "El vidrio está roto" },
  },
  frameMarks: {
    label: "¿Tiene golpes en los bordes?", hint: "Fijate en las cuatro esquinas, sin funda.", short: "Golpes en los bordes",
    options: { nada: "Ninguno", leves: "Roces chicos", visibles: "Golpes que se notan", roto: "Está doblado o hundido" },
  },
  backMarks: {
    label: "¿Cómo está la tapa trasera?", hint: "Incluí el vidrio de las cámaras.", short: "Tapa trasera",
    options: { nada: "Sin marcas", leves: "Rayas finas", visibles: "Rayas que se notan", roto: "Está rota" },
  },
} as const satisfies Record<string, { label: string; hint: string; short: string; options: Record<Mark, string> }>;
export type MarkField = keyof typeof MARK_QUESTIONS;
export const MARK_FIELDS = Object.keys(MARK_QUESTIONS) as MarkField[];

/** Manda la peor respuesta. Sin las tres, todavía no hay estado. */
export function cosmeticOf(r: Partial<Record<MarkField, Mark | null>>): (typeof COSMETIC)[number] | null {
  const levels = MARK_FIELDS.map((f) => MARKS.indexOf(r[f] as Mark));
  return levels.includes(-1) ? null : COSMETIC[Math.max(...levels)];
}

export const WORKS = ["funciona", "falla", "no-se"] as const;
export const WORKS_LABEL: Record<(typeof WORKS)[number], string> = {
  funciona: "Funciona bien",
  falla: "Tiene fallas",
  "no-se": "No sé",
};

export const YES_NO_UNSURE = ["no", "si", "no-se"] as const;
export const YES_NO_UNSURE_LABEL: Record<(typeof YES_NO_UNSURE)[number], string> = {
  no: "No",
  si: "Sí",
  "no-se": "No sé",
};

export const PARTS = ["bateria", "pantalla", "camaras", "tapa-trasera", "carga", "otro"] as const;
export const PARTS_LABEL: Record<(typeof PARTS)[number], string> = {
  bateria: "Batería",
  pantalla: "Pantalla",
  camaras: "Cámaras",
  "tapa-trasera": "Tapa trasera",
  carga: "Pin de carga",
  otro: "Otra pieza",
};

const works = z.enum(WORKS, requiredChoice);
const marks = z.enum(MARKS, requiredChoice);

export const tradeInSchema = z
  .object({
    ...modelFields,
    ...contactFields,
    storageGb: z.string().min(1, "Elegí la capacidad"),
    color: text(40),
    batteryUnknown: z.boolean(),
    batteryPct: z.string().trim(),
    screenMarks: marks,
    frameMarks: marks,
    backMarks: marks,
    screen: works,
    biometrics: works,
    cameras: works,
    charging: works,
    repaired: z.enum(YES_NO_UNSURE, requiredChoice),
    replacedParts: z.array(z.enum(PARTS)),
    otherIssues: text(400),
    desired: text(80).min(1, "Elegí un equipo o marcá que todavía no sabés"),
  })
  .refine(otherModelNamed, rule("otherModel", "Escribí qué modelo es"))
  .refine(
    (d) => {
      const model = getModel(d.modelId);
      return !d.storageGb || d.storageGb === "no-se" || !model || model.storagesGb.includes(Number(d.storageGb));
    },
    rule("storageGb", "Elegí la capacidad"),
  )
  .refine(
    (d) => {
      const pct = Number(d.batteryPct);
      return d.batteryUnknown || (/^\d{1,3}$/.test(d.batteryPct) && pct >= 1 && pct <= 100);
    },
    rule("batteryPct", "Ingresá un número entre 1 y 100, o marcá que no lo sabés"),
  )
  .refine(
    (d) => d.repaired !== "si" || d.replacedParts?.length > 0,
    rule("replacedParts", "Marcá al menos una pieza"),
  );
export type TradeInRequest = z.infer<typeof tradeInSchema>;

// ---------- Servicio técnico ----------

export const FAULTS = [
  "bateria",
  "pantalla",
  "carga",
  "camara",
  "audio",
  "no-enciende",
  "otra",
  "no-se",
] as const;
export const FAULT_LABEL: Record<(typeof FAULTS)[number], string> = {
  bateria: "Batería",
  pantalla: "Pantalla",
  carga: "No carga bien",
  camara: "Cámara",
  audio: "Audio o micrófono",
  "no-enciende": "No enciende",
  otra: "Otra falla",
  "no-se": "No sé qué tiene",
};

export const repairSchema = z
  .object({
    ...modelFields,
    ...contactFields,
    fault: z.enum(FAULTS, requiredChoice),
    symptoms: text(600).min(3, "Contanos qué le pasa, aunque sea en pocas palabras"),
    physicalDamage: z.enum(YES_NO_UNSURE, requiredChoice),
    liquid: z.enum(YES_NO_UNSURE, requiredChoice),
    repaired: z.enum(YES_NO_UNSURE, requiredChoice),
    previousRepairs: text(300),
  })
  .refine(otherModelNamed, rule("otherModel", "Escribí qué modelo es"));
export type RepairRequest = z.infer<typeof repairSchema>;

// ---------- Asesor ----------

export const USES = ["redes-y-fotos", "trabajo", "juegos-y-video", "uso-diario"] as const;
export const USE_LABEL: Record<(typeof USES)[number], string> = {
  "uso-diario": "Uso diario",
  "redes-y-fotos": "Redes y fotos",
  trabajo: "Trabajo",
  "juegos-y-video": "Juegos y video",
};
export const IMPORTANCE = ["poca", "media", "mucha"] as const;
export const IMPORTANCE_LABEL: Record<(typeof IMPORTANCE)[number], string> = {
  poca: "Poco",
  media: "Más o menos",
  mucha: "Mucho",
};
export const CONDITION_PREFERENCE = ["indistinto", "nuevo", "usado"] as const;
export const CONDITION_PREFERENCE_LABEL: Record<(typeof CONDITION_PREFERENCE)[number], string> = {
  indistinto: "Me da igual",
  nuevo: "Nuevo",
  usado: "Usado",
};

export const advisorSchema = z.object({
  budgetUsd: z
    .string()
    .trim()
    .regex(/^\d{2,5}$/, "Ingresá un monto en dólares, solo números"),
  use: z.enum(USES, requiredChoice),
  camera: z.enum(IMPORTANCE, requiredChoice),
  battery: z.enum(IMPORTANCE, requiredChoice),
  condition: z.enum(CONDITION_PREFERENCE, requiredChoice),
  minStorageGb: z.enum(["0", "128", "256", "512"], requiredChoice),
  hasTradeIn: z.enum(["si", "no"], requiredChoice),
});
export type AdvisorRequest = z.infer<typeof advisorSchema>;

// ---------- Agenda ----------

export const bookingSchema = z.object({
  name: contactFields.name,
  phone: phoneSchema,
  reason: z.enum(["compra", "canje", "servicio", "retiro"], requiredChoice),
  starts: z.iso.datetime({ offset: true, error: "Elegí un horario" }),
  sku: text(40),
});
export type BookingRequest = z.infer<typeof bookingSchema>;

/** Horario de atención: lunes a viernes de 10 a 18, sábados de 10 a 13, domingos cerrado. */
const closingHour = (day: string) => [null, 18, 18, 18, 18, 18, 13][weekdayOf(day)];
/** Turnos de media hora que entran en ese día: el último termina a la hora de cierre. */
export function visitTimes(day: string): string[] {
  const closes = isDay(day) ? closingHour(day) : null;
  return closes ? Array.from({ length: (closes - 10) * 2 }, (_, i) => `${10 + Math.floor(i / 2)}:${i % 2 ? "30" : "00"}`) : [];
}
/** Los días abiertos de la semana que empieza mañana. */
export const visitDays = (from: string): string[] =>
  Array.from({ length: 7 }, (_, i) => addDays(from, i + 1)).filter((d) => visitTimes(d).length > 0);

export const visitSchema = z
  .object({
    name: contactFields.name,
    reason: bookingSchema.shape.reason,
    day: z.string("Elegí un día").refine((d) => visitTimes(d).length > 0, "Elegí un día"),
    time: z.string("Elegí un horario"),
  })
  .refine((d) => visitTimes(d.day ?? "").includes(d.time), rule("time", "Elegí un horario"));
export type VisitRequest = z.infer<typeof visitSchema>;
