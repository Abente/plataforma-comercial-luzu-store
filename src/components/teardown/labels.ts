/**
 * Etiquetas del cuadro final, en % de la escena. Se ajustaron a partir de los anclas.json que escribe
 * tools/render/teardown.py: si cambia la coreografía, hay que revisarlas.
 * `wide` es el encuadre apaisado y `tall` el vertical; `right` alinea el nombre en la columna derecha.
 */
interface Position { x: number; y: number; line: string }
interface PartLabel {
  id: string;
  name: string;
  /** Nombre para el encuadre vertical, donde hay menos lugar. */
  short?: string;
  wide: Position & { above?: boolean };
  tall: Position & { right?: boolean };
}

const column = (y: number, fromX: number, fromY = y) => ({ x: 67, y, right: true, line: `${fromX},${fromY} 63.5,${y} 66,${y}` });
const above = (x: number, top: number) => ({ x, y: top - 3, above: true, line: `${x},${top - 2.5} ${x},${top}` });
const below = (x: number, bottom: number) => ({ x, y: bottom + 3, line: `${x},${bottom} ${x},${bottom + 2.5}` });

export const LABELS: PartLabel[] = [
  { id: "pantalla", name: "Pantalla", wide: above(9.5, 19), tall: column(7.8, 60) },
  { id: "sensores", name: "Auricular y sensores", wide: above(21, 17.5), tall: column(13.5, 56, 16) },
  { id: "tapas", name: "Tapas de conectores", wide: { ...below(24.8, 66), x: 22.4 }, tall: column(20.2, 48) },
  { id: "bateria", name: "Batería", wide: above(32.4, 36), tall: column(29.5, 43, 30) },
  { id: "placa", name: "Placa lógica", wide: above(42.5, 23.5), tall: column(39.5, 56, 40) },
  { id: "camaras", name: "Cámaras", wide: above(53.6, 20.5), tall: column(46.3, 54) },
  { id: "haptico", name: "Motor háptico", wide: below(31.8, 82), tall: { x: 12, y: 38, line: "11.6,36.4 11.6,37.6" } },
  { id: "parlante", name: "Parlante", wide: below(47.5, 83.5), tall: { x: 8.5, y: 46, line: "" } },
  { id: "puerto", name: "Puerto USB-C", short: "Puerto", wide: { ...below(53.4, 79.5), x: 56.5 }, tall: { x: 12, y: 51.6, line: "" } },
  { id: "marco", name: "Marco", wide: above(63.6, 17.5), tall: column(60, 61.5) },
  { id: "bobina", name: "Bobina de carga", wide: { x: 73, y: 85, line: "73,65 73,84" }, tall: column(71.5, 47) },
  { id: "tapa", name: "Tapa trasera", wide: above(82, 17.5), tall: column(83, 59, 81) },
];
