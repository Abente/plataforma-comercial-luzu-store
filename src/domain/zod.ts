import { z } from "zod";

// Zod compila validadores con eval si puede; la CSP lo prohíbe y cada intento queda como violación.
// Importar siempre desde acá: la configuración tiene que correr antes de definir cualquier esquema.
z.config({ jitless: true });

export { z };
