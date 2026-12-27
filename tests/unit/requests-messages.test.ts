import { describe, expect, it } from "vitest";
import { demoInventory } from "../../content/demo-inventory";
import { businessSchema } from "@/domain/content";
import { parseInventory, toPublicProduct } from "@/domain/inventory";
import { cosmeticOf, repairSchema, tradeInSchema, visitDays, visitSchema, visitTimes, type TradeInRequest } from "@/domain/requests";
import { buildContact } from "@/services/contact";
import { productMessage, tradeInMessage } from "@/services/messages";

const valid: TradeInRequest = {
  modelId: "iphone-13", otherModel: "", storageGb: "128", color: "", batteryUnknown: false, batteryPct: "86",
  screenMarks: "nada", frameMarks: "leves", backMarks: "nada", screen: "funciona", biometrics: "funciona", cameras: "funciona", charging: "falla",
  repaired: "si", replacedParts: ["bateria"], otherIssues: "", desired: "Todavía no sé", name: "Ana", phone: "", instagram: "",
};
const errorsIn = (schema: typeof tradeInSchema | typeof repairSchema, data: unknown) =>
  new Set(schema.safeParse(data).error?.issues.map((i) => String(i.path[0])));

describe("solicitud de canje", () => {
  it("acepta una solicitud completa", () => {
    expect(tradeInSchema.safeParse(valid).success).toBe(true);
  });
  it("valida las reglas condicionales aunque falten pasos posteriores", () => {
    const partial = { modelId: "otro", otherModel: "", storageGb: "128", color: "", batteryUnknown: false, batteryPct: "150", repaired: "si", replacedParts: [] };
    const errors = errorsIn(tradeInSchema, partial);
    expect(errors).toContain("otherModel");
    expect(errors).toContain("batteryPct");
    expect(errors).toContain("replacedParts");
  });
  it("rechaza una capacidad que el modelo no tiene", () => {
    expect(errorsIn(tradeInSchema, { ...valid, storageGb: "2048" })).toContain("storageGb");
  });
  it("no exige batería si no la sabe", () => {
    expect(tradeInSchema.safeParse({ ...valid, batteryPct: "", batteryUnknown: true }).success).toBe(true);
  });
});

describe("turnos", () => {
  it("cada media hora: de 10 a 18 en la semana, de 10 a 13 el sábado y domingo cerrado", () => {
    expect(visitTimes("2026-12-28")).toHaveLength(16);
    expect(visitTimes("2026-12-28").at(-1)).toBe("17:30");
    expect(visitTimes("2027-01-02")).toEqual(["10:00", "10:30", "11:00", "11:30", "12:00", "12:30"]);
    expect(visitTimes("2027-01-03")).toEqual([]);
    expect(visitDays("2026-12-27")).toEqual(["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]);
  });
  it("rechaza un horario que ese día no existe", () => {
    const visit = { name: "Ana", reason: "compra", day: "2027-01-02", time: "12:30" };
    expect(visitSchema.safeParse(visit).success).toBe(true);
    expect(visitSchema.safeParse({ ...visit, time: "17:30" }).success).toBe(false);
  });
});

describe("estado estético", () => {
  it("manda la peor respuesta y no se adelanta si falta alguna", () => {
    expect(cosmeticOf({ screenMarks: "nada", frameMarks: "nada", backMarks: "nada" })).toBe("como-nuevo");
    expect(cosmeticOf({ screenMarks: "nada", frameMarks: "leves", backMarks: "nada" })).toBe("detalles-leves");
    expect(cosmeticOf({ screenMarks: "visibles", frameMarks: "leves", backMarks: "nada" })).toBe("marcas-visibles");
    expect(cosmeticOf({ screenMarks: "nada", frameMarks: "nada", backMarks: "roto" })).toBe("golpes-o-roturas");
    expect(cosmeticOf({ screenMarks: "nada", frameMarks: "nada" })).toBeNull();
  });
  it("el mensaje lleva el estado y el detalle de cada parte", () => {
    expect(tradeInMessage(valid, "C-1")).toContain("Estética: Detalles leves\n- Rayas en la pantalla: Ninguna\n- Golpes en los bordes: Roces chicos\n- Tapa trasera: Sin marcas");
  });
});

describe("mensajes", () => {
  const product = toPublicProduct(parseInventory(demoInventory()).records[1]);
  it("arma el texto acordado, con referencia y origen", () => {
    expect(productMessage(product, "ficha")).toBe(
      "Hola Luzu! Estoy interesado en el iPhone 15, 128 GB, usado. Quería consultar disponibilidad y coordinar la compra.\n\nRef: DEMO-002 · web-ficha",
    );
  });
  it("el canje nombra Face ID o Touch ID según el modelo y no incluye importes", () => {
    expect(tradeInMessage(valid, "C-1")).toContain("Face ID: Funciona bien");
    expect(tradeInMessage({ ...valid, modelId: "iphone-se-3" }, "C-1")).toContain("Touch ID: Funciona bien");
    expect(tradeInMessage(valid, "C-1")).not.toMatch(/USD|\$/);
  });
});

describe("canal de contacto", () => {
  const message = "Hola & chau\n#1 100%";
  it("codifica el texto para WhatsApp", () => {
    const { href } = buildContact({ whatsapp: "5491100000000", instagram: "luzu_store" }, message);
    expect(new URL(href).pathname).toBe("/5491100000000");
    expect(new URL(href).searchParams.get("text")).toBe(message);
  });
  it("sin número confirmado usa Instagram", () => {
    expect(buildContact({ whatsapp: null, instagram: "luzu_store" }, message)).toEqual({
      channel: "instagram", href: "https://ig.me/m/luzu_store", message,
    });
  });
  it("rechaza números mal cargados", () => {
    const shape = businessSchema.shape.whatsapp;
    for (const bad of ["1112345678", "+5491112345678", "54911 1234 5678", "540111512345678"]) {
      expect(shape.safeParse(bad).success).toBe(false);
    }
  });
});
