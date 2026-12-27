import { config } from "zod";

// Zod compila validadores con eval si puede; la CSP lo prohíbe y cada intento queda como violación.
// Importar siempre desde acá: la configuración tiene que correr antes de definir cualquier esquema.
config({ jitless: true });

// Se importa como `import * as z from "./zod"`: así el navegador recibe solo las funciones usadas y no los mensajes en 50 idiomas.
export * from "zod";
