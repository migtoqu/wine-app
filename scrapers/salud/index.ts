// Salud de las fuentes: lee fuentes y ejecuciones de la BD y escribe el informe en Markdown
// (vacío si todo va bien). Lo usa el workflow salud-fuentes.yml para abrir, actualizar o cerrar
// una única issue. Uso: node scrapers/salud/index.ts <fichero-de-salida>
import { writeFileSync } from "node:fs";
import { crearClienteDb, sinError } from "../lib/db.ts";
import { evaluarSalud, informeSalud, vigilada, type EjecucionSalud, type ErrorWebSalud, type FuenteSalud } from "./evaluar.ts";

const salida = process.argv[2];
if (!salida) {
  console.error("Uso: node scrapers/salud/index.ts <fichero-de-salida>");
  process.exit(64);
}

const db = crearClienteDb();
const ahora = new Date();
const fuentes: FuenteSalud[] = sinError(
  await db.from("fuentes").select("id, slug, nombre, tipo, frecuencia").eq("activa", true).neq("tipo", "bodega"),
  "leer fuentes",
);
const desde = new Date(ahora.getTime() - 90 * 86_400_000).toISOString();
const ejecuciones: EjecucionSalud[] = sinError(
  await db
    .from("ejecuciones_scraper")
    .select("fuente_id, inicio, estado, run_url")
    .gte("inicio", desde)
    .in("fuente_id", fuentes.map((f) => f.id))
    .order("inicio", { ascending: false })
    .limit(5000),
  "leer ejecuciones",
);

// Errores de la web (instrumentation.ts y pantallas de error) del último día.
const erroresWeb: ErrorWebSalud[] = sinError(
  await db
    .from("errores_web")
    .select("origen, ruta, mensaje, veces, ultimo")
    .gte("ultimo", new Date(ahora.getTime() - 86_400_000).toISOString())
    .order("veces", { ascending: false })
    .limit(30),
  "leer errores de la web",
);

const problemas = evaluarSalud(fuentes, ejecuciones, ahora);
const vigiladas = fuentes.filter(vigilada).length;
writeFileSync(salida, informeSalud(problemas, vigiladas, ahora, erroresWeb));
console.log(`${vigiladas} fuentes vigiladas, ${problemas.length} aviso(s), ${erroresWeb.length} error(es) de la web`);
for (const p of problemas) console.log(`  ${p.slug}: ${p.detalle}`);
