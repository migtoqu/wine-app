import { destacarPremios } from "./awards";
import type { Anada, CrianzaVino, Premio, TipoVino, VinoFicha } from "./types";

// Descripción de la ficha de vino generada con plantillas a partir de nuestros datos (tipo,
// crianza, bodega, D.O., uvas, meses en barrica, grado, premios y maridaje), para los vinos
// sin texto de la fuente. Sin LLM: frases fijas con huecos. Solo afirma lo que hay en la BD;
// el maridaje, si la ficha no lo trae, es una orientación general por tipo y crianza.
// Módulo puro (lo prueba descripcion.test.ts).

export type Idioma = "es" | "en";

type DatosDescripcion = Pick<VinoFicha, "nombre" | "tipo" | "crianza" | "bodega" | "denominacion" | "anadas">;

const TIPO: Record<Idioma, Record<TipoVino, string>> = {
  es: {
    tinto: "tinto",
    blanco: "blanco",
    rosado: "rosado",
    espumoso: "espumoso",
    generoso: "generoso",
    dulce: "dulce",
    naranja: "naranja",
  },
  en: {
    tinto: "red",
    blanco: "white",
    rosado: "rosé",
    espumoso: "sparkling",
    generoso: "fortified",
    dulce: "sweet",
    naranja: "orange",
  },
};

const CRIANZA: Record<Idioma, Partial<Record<CrianzaVino, string>>> = {
  es: { joven: "joven", roble: "roble", crianza: "crianza", reserva: "reserva", gran_reserva: "gran reserva" },
  en: { joven: "young", roble: "oak-aged (roble)", crianza: "crianza", reserva: "reserva", gran_reserva: "gran reserva" },
};

const DENOMINACION: Record<Idioma, Record<string, string>> = {
  es: { doca: "D.O.Ca.", do: "D.O.", do_pago: "D.O. Pago", vc: "Vino de Calidad", igp: "IGP" },
  en: { doca: "DOCa", do: "DO", do_pago: "DO Pago", vc: "Vino de Calidad", igp: "PGI" },
};

const MEDALLA: Record<Idioma, Record<string, string>> = {
  es: { gran_oro: "Gran Medalla de Oro", oro: "Medalla de Oro", plata: "Medalla de Plata", bronce: "Medalla de Bronce" },
  en: { gran_oro: "Grand Gold Medal", oro: "Gold Medal", plata: "Silver Medal", bronce: "Bronze Medal" },
};

// Orientación general de maridaje cuando la ficha no trae el suyo.
function maridajeGeneral(lang: Idioma, tipo: TipoVino, crianza: CrianzaVino | null): string | null {
  const larga = crianza === "reserva" || crianza === "gran_reserva" || crianza === "crianza";
  const es: Record<TipoVino, string> = {
    tinto: larga
      ? "carnes rojas, asados, caza y quesos curados"
      : "embutidos, arroces de carne, legumbres y carnes a la brasa",
    blanco: "pescados, mariscos, arroces y quesos frescos",
    rosado: "arroces, pastas, ensaladas y cocina mediterránea",
    espumoso: "aperitivos, mariscos, fritos y arroces",
    generoso: "aperitivos, frutos secos, jamón y quesos",
    dulce: "postres, foie y quesos azules",
    naranja: "verduras asadas, cocina especiada y quesos",
  };
  const en: Record<TipoVino, string> = {
    tinto: larga
      ? "red meat, roasts, game and cured cheeses"
      : "charcuterie, meat rice dishes, pulses and grilled meat",
    blanco: "fish, seafood, rice dishes and fresh cheeses",
    rosado: "rice dishes, pasta, salads and Mediterranean food",
    espumoso: "appetisers, seafood, fried food and rice dishes",
    generoso: "appetisers, nuts, ham and cheese",
    dulce: "desserts, foie gras and blue cheese",
    naranja: "roasted vegetables, spiced food and cheese",
  };
  return (lang === "es" ? es : en)[tipo] ?? null;
}

function lista(lang: Idioma, partes: string[]): string {
  if (partes.length <= 1) return partes[0] ?? "";
  const y = lang === "es" ? " y " : " and ";
  return `${partes.slice(0, -1).join(", ")}${y}${partes.at(-1)}`;
}

function numero(lang: Idioma, n: number): string {
  return new Intl.NumberFormat(lang === "es" ? "es-ES" : "en-GB", { maximumFractionDigits: 1 }).format(n);
}

/** La añada más reciente que tenga el dato pedido. */
function conDato<T>(anadas: Anada[], f: (a: Anada) => T | null | undefined): T | null {
  for (const a of anadas) {
    const v = f(a);
    if (v !== null && v !== undefined && !(Array.isArray(v) && v.length === 0)) return v;
  }
  return null;
}

function uvas(lang: Idioma, anadas: Anada[]): string | null {
  const variedades = conDato(anadas, (a) => a.variedades);
  if (!variedades) return null;
  const nombres = variedades.slice(0, 4).map((v) => {
    const nombre = v.nombre.toLocaleLowerCase(lang === "es" ? "es-ES" : "en-GB");
    return v.porcentaje !== null && variedades.length > 1 ? `${nombre} (${numero(lang, v.porcentaje)} %)` : nombre;
  });
  if (variedades.length === 1) {
    return lang === "es" ? `Monovarietal de ${nombres[0]}.` : `A single-varietal ${nombres[0]}.`;
  }
  const mas = variedades.length > 4 ? (lang === "es" ? " y otras" : " and others") : "";
  return lang === "es"
    ? `Elaborado con ${lista(lang, nombres)}${mas}.`
    : `Made from ${lista(lang, nombres)}${mas}.`;
}

function premio(lang: Idioma, premios: Premio[]): string | null {
  if (premios.length === 0) return null;
  const [mejor] = destacarPremios(premios, 1);
  if (!mejor) return null;
  const cuantos =
    lang === "es"
      ? premios.length === 1
        ? "Tiene un premio en concursos y guías"
        : `Suma ${premios.length} premios en concursos y guías`
      : premios.length === 1
        ? "It has one award from competitions and guides"
        : `It has ${premios.length} awards from competitions and guides`;
  let que: string | null = null;
  if (mejor.puntos !== null) {
    que = lang === "es" ? `${numero(lang, mejor.puntos)} puntos` : `${numero(lang, mejor.puntos)} points`;
  } else if (mejor.medalla) {
    que = MEDALLA[lang][mejor.medalla];
  } else if (mejor.distincion) {
    que = mejor.distincion;
  }
  if (!que) return `${cuantos}.`;
  const donde = `${mejor.certamen.nombre}${mejor.edicion ? ` ${mejor.edicion}` : ""}`;
  if (premios.length === 1) {
    return lang === "es" ? `Tiene ${que} en ${donde}.` : `It scored ${que} in ${donde}.`;
  }
  return lang === "es"
    ? `${cuantos}; el más destacado, ${que} en ${donde}.`
    : `${cuantos}; the best, ${que} in ${donde}.`;
}

/**
 * Descripción generada del vino. null si no hay datos para más de una frase de presentación
 * (no aporta nada frente a la cabecera de la ficha).
 */
export function describirVino(lang: Idioma, vino: DatosDescripcion, premios: Premio[]): string | null {
  const tipo = TIPO[lang][vino.tipo];
  const crianza = vino.crianza ? CRIANZA[lang][vino.crianza] : undefined;
  const origen = vino.denominacion
    ? `${DENOMINACION[lang][vino.denominacion.tipo] ?? ""} ${vino.denominacion.nombre}`.trim()
    : vino.bodega.region;
  const lugar = vino.bodega.municipio;

  let presentacion: string;
  if (lang === "es") {
    presentacion = `${vino.nombre} es un ${tipo}${crianza ? ` ${crianza}` : ""} de ${vino.bodega.nombre}`;
    if (lugar) presentacion += ` (${lugar})`;
    if (origen) presentacion += vino.denominacion ? `, en la ${origen}` : `, en ${origen}`;
  } else {
    presentacion = `${vino.nombre} is a ${crianza ? `${crianza} ` : ""}${tipo} wine from ${vino.bodega.nombre}`;
    if (lugar) presentacion += ` (${lugar})`;
    if (origen) presentacion += `, ${origen}`;
  }
  presentacion += ".";

  const frases: string[] = [];
  const u = uvas(lang, vino.anadas);
  if (u) frases.push(u);

  const meses = conDato(vino.anadas, (a) => a.meses_crianza);
  if (meses && meses > 0) {
    frases.push(
      lang === "es"
        ? `Tiene ${meses} ${meses === 1 ? "mes" : "meses"} de crianza.`
        : `Aged for ${meses} ${meses === 1 ? "month" : "months"}.`,
    );
  }
  const grado = conDato(vino.anadas, (a) => a.grado);
  if (grado) frases.push(lang === "es" ? `Tiene ${numero(lang, grado)} % vol.` : `${numero(lang, grado)}% ABV.`);

  const p = premio(lang, premios);
  if (p) frases.push(p);

  const temp = conDato(vino.anadas, (a) =>
    a.temp_servicio_min !== null && a.temp_servicio_max !== null ? [a.temp_servicio_min, a.temp_servicio_max] : null,
  );
  if (temp) {
    frases.push(
      lang === "es"
        ? `Se sirve entre ${temp[0]} y ${temp[1]} °C.`
        : `Serve at ${temp[0]}–${temp[1]} °C.`,
    );
  }

  // El maridaje propio de la ficha ya se enseña en la añada: aquí solo la orientación general.
  const propio = conDato(vino.anadas, (a) => a.maridaje?.trim() || null);
  if (!propio) {
    const m = maridajeGeneral(lang, vino.tipo, vino.crianza);
    if (m) frases.push(lang === "es" ? `Suele ir bien con ${m}.` : `It usually pairs well with ${m}.`);
  }

  if (frases.length === 0) return null;
  return [presentacion, ...frases].join(" ");
}
