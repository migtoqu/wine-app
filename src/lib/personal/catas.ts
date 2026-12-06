// Diario de catas: validación del formulario y utilidades de presentación.
// Módulo puro (sin Supabase ni Next) para poder testearlo. Los límites son los
// de las restricciones de la tabla (20261130100000_diario_catas.sql).

import type { Dictionary } from "@/i18n/dictionaries/es";
import { isUuid } from "./validation";

export const CATA_MAX_BODEGAS = 30;
export const CATA_MAX_VINOS = 60;

export type CataField = "fecha" | "titulo" | "lugar" | "notas" | "bodegas" | "vinos";
export type CataErrorKey = "required" | "tooLong" | "date" | "tooMany" | "invalid";

export type CataBodegaInput = { bodega_id: string | null; nombre: string };

export type CataVinoInput = {
  vino_id: string | null;
  bodega_id: string | null;
  nombre: string;
  bodega_nombre: string | null;
  anio: number | null;
  comentario: string | null;
  valoracion: number | null;
};

export type CataInput = {
  fecha: string;
  titulo: string | null;
  lugar: string | null;
  notas: string | null;
  bodegas: CataBodegaInput[];
  vinos: CataVinoInput[];
};

// Errores por fila de vino (índice → campo → error).
export type CataVinoErrors = Record<number, Partial<Record<"nombre" | "anio" | "comentario" | "bodega_nombre", CataErrorKey>>>;

export type CataErrors = Partial<Record<CataField, CataErrorKey>> & { vinoRows?: CataVinoErrors };

type Result = { ok: true; data: CataInput } | { ok: false; errors: CataErrors };

const clean = (value: unknown): string =>
  typeof value === "string" ? value.replace(/\r\n?/g, "\n").trim() : "";

function text(form: FormData, name: string): string {
  return clean(form.get(name));
}

function json(form: FormData, name: string): unknown[] | null {
  const raw = form.get(name);
  if (typeof raw !== "string" || raw === "") return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});
const uuid = (v: unknown): string | null => (isUuid(v) ? v.toLowerCase() : null);

export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

export function validateCata(form: FormData): Result {
  const errors: CataErrors = {};

  const fecha = text(form, "fecha");
  if (fecha === "") errors.fecha = "required";
  else if (!isIsoDate(fecha) || fecha < "1900-01-01" || fecha > "2200-12-31") errors.fecha = "date";

  const optional = (field: "titulo" | "lugar" | "notas", max: number): string | null => {
    const value = text(form, field);
    if (value.length > max) errors[field] = "tooLong";
    return value || null;
  };
  const titulo = optional("titulo", 120);
  const lugar = optional("lugar", 200);
  const notas = optional("notas", 5000);

  // Bodegas: se descartan las filas vacías y los duplicados.
  const bodegas: CataBodegaInput[] = [];
  const rawBodegas = json(form, "bodegas");
  if (rawBodegas === null) errors.bodegas = "invalid";
  else {
    const vistas = new Set<string>();
    for (const item of rawBodegas) {
      const o = obj(item);
      const nombre = clean(o.nombre);
      if (nombre === "") continue;
      if (nombre.length > 200) {
        errors.bodegas = "tooLong";
        continue;
      }
      const bodega_id = uuid(o.bodega_id);
      const key = bodega_id ?? nombre.toLowerCase();
      if (vistas.has(key)) continue;
      vistas.add(key);
      bodegas.push({ bodega_id, nombre });
    }
    if (bodegas.length > CATA_MAX_BODEGAS) errors.bodegas = "tooMany";
  }

  // Vinos: una fila sin nombre ni comentario se ignora; con comentario pero sin
  // nombre es un error de esa fila.
  const vinos: CataVinoInput[] = [];
  const rawVinos = json(form, "vinos");
  if (rawVinos === null) errors.vinos = "invalid";
  else {
    const rows: CataVinoErrors = {};
    rawVinos.forEach((item, index) => {
      const o = obj(item);
      const nombre = clean(o.nombre);
      const comentario = clean(o.comentario);
      const bodega_nombre = clean(o.bodega_nombre);
      const anioRaw = clean(typeof o.anio === "number" ? String(o.anio) : o.anio);
      const valoracionRaw = typeof o.valoracion === "number" ? o.valoracion : Number(clean(o.valoracion) || NaN);
      if (nombre === "" && comentario === "" && anioRaw === "") return;

      const row: CataVinoErrors[number] = {};
      if (nombre === "") row.nombre = "required";
      else if (nombre.length > 200) row.nombre = "tooLong";
      if (bodega_nombre.length > 200) row.bodega_nombre = "tooLong";
      if (comentario.length > 2000) row.comentario = "tooLong";
      let anio: number | null = null;
      if (anioRaw !== "") {
        if (!/^\d{4}$/.test(anioRaw) || Number(anioRaw) < 1800 || Number(anioRaw) > 2200) row.anio = "invalid";
        else anio = Number(anioRaw);
      }
      const valoracion =
        Number.isInteger(valoracionRaw) && valoracionRaw >= 1 && valoracionRaw <= 5 ? valoracionRaw : null;

      if (Object.keys(row).length > 0) rows[index] = row;
      vinos.push({
        vino_id: uuid(o.vino_id),
        bodega_id: uuid(o.bodega_id),
        nombre,
        bodega_nombre: bodega_nombre || null,
        anio,
        comentario: comentario || null,
        valoracion,
      });
    });
    if (Object.keys(rows).length > 0) errors.vinoRows = rows;
    if (vinos.length > CATA_MAX_VINOS) errors.vinos = "tooMany";
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, data: { fecha, titulo, lugar, notas, bodegas, vinos } };
}

// Agrupa las catas por mes (clave «AAAA-MM»), en el orden en que llegan.
export function groupByMonth<T extends { fecha: string }>(catas: T[]): { mes: string; catas: T[] }[] {
  const groups: { mes: string; catas: T[] }[] = [];
  for (const cata of catas) {
    const mes = cata.fecha.slice(0, 7);
    const last = groups.at(-1);
    if (last?.mes === mes) last.catas.push(cata);
    else groups.push({ mes, catas: [cata] });
  }
  return groups;
}

// Media de las valoraciones dadas (null si no hay ninguna).
export function mediaValoracion(vinos: { valoracion: number | null }[]): number | null {
  const v = vinos.flatMap((x) => (x.valoracion ? [x.valoracion] : []));
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
}

// Textos que el formulario (Client Component) necesita: sin funciones.
export type CataFormLabels = Pick<Dictionary["catas"], "fields" | "errors" | "save" | "cancel" | "rating"> & {
  picker: Dictionary["cava"]["picker"];
  photo: Omit<Dictionary["catas"]["photo"], "alt">;
};

export function cataFormLabels(dict: Dictionary): CataFormLabels {
  const { fields, errors, save, cancel, rating } = dict.catas;
  const { label, add, change, remove, preview, processing, unreadable } = dict.catas.photo;
  const photo = { label, add, change, remove, preview, processing, unreadable };
  return { fields, errors, save, cancel, rating, picker: dict.cava.picker, photo };
}

// --- Vista de calendario --------------------------------------------------------

export const VISTAS_CATAS = ["lista", "calendario"] as const;
export type VistaCatas = (typeof VISTAS_CATAS)[number];

const MES_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;

// ?vista=calendario&mes=AAAA-MM. Un mes ausente o raro cae en `mesActual`.
export function parseCatasParams(
  params: Record<string, string | string[] | undefined>,
  mesActual: string,
): { vista: VistaCatas; mes: string } {
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const vista = first(params.vista) === "calendario" ? "calendario" : "lista";
  const mes = first(params.mes) ?? "";
  const m = MES_RE.exec(mes);
  const valido = m && Number(m[1]) >= 1900 && Number(m[1]) <= 2200;
  return { vista, mes: valido ? mes : mesActual };
}

// Mes anterior o siguiente («2026-01» − 1 → «2025-12»).
export function sumarMes(mes: string, delta: number): string {
  const [y, m] = mes.split("-").map(Number);
  const total = y * 12 + (m - 1) + delta;
  return `${String(Math.floor(total / 12)).padStart(4, "0")}-${String((total % 12) + 1).padStart(2, "0")}`;
}

export type DiaCalendario = { fecha: string; delMes: boolean };

// Semanas (de lunes a domingo) que cubren el mes, con los días de los meses
// vecinos para completar la primera y la última.
export function semanasDelMes(mes: string): DiaCalendario[][] {
  const [y, m] = mes.split("-").map(Number);
  const primero = new Date(Date.UTC(y, m - 1, 1));
  const desfase = (primero.getUTCDay() + 6) % 7; // lunes = 0
  const diasMes = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const celdas = Math.ceil((desfase + diasMes) / 7) * 7;
  const semanas: DiaCalendario[][] = [];
  for (let i = 0; i < celdas; i++) {
    const d = new Date(Date.UTC(y, m - 1, 1 - desfase + i));
    const fecha = d.toISOString().slice(0, 10);
    if (i % 7 === 0) semanas.push([]);
    semanas.at(-1)!.push({ fecha, delMes: fecha.startsWith(mes) });
  }
  return semanas;
}
