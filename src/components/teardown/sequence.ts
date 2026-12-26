import { frameUrl, loadOrder, type Layout } from "./config";

const PARALLEL = 6;
/** Cuadros descomprimidos a cada lado del actual. Tenerlos todos ocuparía cientos de MB de memoria. */
const WINDOW = 7;

/** Descarga los cuadros comprimidos y descomprime, fuera del hilo principal, solo los cercanos al actual. */
export class FrameSequence {
  private blobs = new Map<number, Blob>();
  private bitmaps = new Map<number, ImageBitmap>();
  private decoding = new Set<number>();
  private abort = new AbortController();
  private target = 0;
  private drawn = -1;
  private context: CanvasRenderingContext2D | null;

  constructor(
    private canvas: HTMLCanvasElement,
    private layout: Layout,
    private onDraw: (frame: number) => void,
  ) {
    this.context = canvas.getContext("2d", { alpha: false });
  }

  load(step: number) {
    const queue = loadOrder(step);
    const worker = async () => {
      for (let frame = queue.shift(); frame !== undefined; frame = queue.shift()) {
        try {
          const response = await fetch(frameUrl(this.layout, frame), { signal: this.abort.signal });
          if (!response.ok) continue;
          this.blobs.set(frame, await response.blob());
          this.show(this.target);
        } catch {
          // Un cuadro que no llega no corta la animación: se dibuja el más cercano.
          if (this.abort.signal.aborted) return;
        }
      }
    };
    for (let i = 0; i < PARALLEL; i++) void worker();
  }

  show(frame: number) {
    this.target = frame;
    const wanted = [...this.blobs.keys()].sort((a, b) => Math.abs(a - frame) - Math.abs(b - frame)).slice(0, WINDOW * 2 + 1);
    const keep = new Set(wanted);
    for (const [key, bitmap] of this.bitmaps) {
      if (!keep.has(key)) {
        bitmap.close();
        this.bitmaps.delete(key);
      }
    }
    for (const key of wanted) if (!this.bitmaps.has(key) && !this.decoding.has(key)) void this.decode(key);
    this.draw();
  }

  private async decode(frame: number) {
    this.decoding.add(frame);
    try {
      const bitmap = await createImageBitmap(this.blobs.get(frame)!);
      if (this.abort.signal.aborted || Math.abs(frame - this.target) > WINDOW * 8) return bitmap.close();
      this.bitmaps.set(frame, bitmap);
      this.draw();
    } catch {
      this.blobs.delete(frame);
    } finally {
      this.decoding.delete(frame);
    }
  }

  private draw() {
    let best = -1;
    for (const key of this.bitmaps.keys()) {
      if (best < 0 || Math.abs(key - this.target) < Math.abs(best - this.target)) best = key;
    }
    if (best < 0 || best === this.drawn || !this.context) return;
    const bitmap = this.bitmaps.get(best)!;
    if (this.canvas.width !== bitmap.width || this.canvas.height !== bitmap.height) {
      this.canvas.width = bitmap.width;
      this.canvas.height = bitmap.height;
    }
    this.context.drawImage(bitmap, 0, 0);
    this.drawn = best;
    this.onDraw(best);
  }

  destroy() {
    this.abort.abort();
    for (const bitmap of this.bitmaps.values()) bitmap.close();
    this.bitmaps.clear();
    this.blobs.clear();
  }
}
