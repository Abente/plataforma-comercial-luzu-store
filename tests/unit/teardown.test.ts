import { describe, expect, it } from "vitest";
import { FRAME_COUNT, frameAt, LAST_FRAME, loadOrder, stageAt, STAGES } from "@/components/teardown/config";

describe("secuencia de desarme", () => {
  it("empieza armado, termina desarmado y nunca retrocede", () => {
    const frames = Array.from({ length: 401 }, (_, i) => frameAt(i / 400));
    expect(frames[0]).toBe(0);
    expect(frames.at(-1)).toBe(LAST_FRAME);
    expect(frames).toEqual([...frames].sort((a, b) => a - b));
    expect(new Set(frames).size).toBe(FRAME_COUNT);
  });

  it("tolera el rebote del scroll fuera de rango", () => {
    expect(frameAt(-0.2)).toBe(0);
    expect(frameAt(1.2)).toBe(LAST_FRAME);
  });

  it("asigna un texto a cada cuadro", () => {
    expect(stageAt(0)).toBe(0);
    expect(stageAt(LAST_FRAME)).toBe(STAGES.length - 1);
  });

  it("descarga primero los extremos y, con ahorro de datos, solo una parte", () => {
    expect(loadOrder().slice(0, 2)).toEqual([0, LAST_FRAME]);
    expect([...loadOrder()].sort((a, b) => a - b)).toEqual(Array.from({ length: FRAME_COUNT }, (_, i) => i));
    expect(loadOrder(4)).toHaveLength(26);
  });
});
