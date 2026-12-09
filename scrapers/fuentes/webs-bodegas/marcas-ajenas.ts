// Vinos con la marca de otra bodega en la web de una bodega: reventa («Protos Verdejo» en la tienda
// de Reina de Castilla) o catálogo de grupo («Valdubón Crianza» en la web de Solar Viejo). El vino es
// de la otra bodega, así que no se crea en la del sitio: va a revisión con la candidata.
//
// La marca de una bodega es su nombre sin palabras genéricas («Bodegas», «Viñedos», «Hermanos»…),
// municipios, D.O. ni uvas: «Bodegas José Pariente» → «jose pariente». Para no confundir palabras
// corrientes con marcas:
//   - marca de varias palabras: el vino tiene que llevarlas todas («Blanco José Pariente»);
//   - marca de una palabra: de 6 letras o más, al principio del nombre del vino y seguida solo de
//     palabras descriptivas («Protos Verdejo», «Beronia vino blanco»; no «Gran Vino de Protos» ni
//     «Corona de Aragón Crianza», que es otra marca), y que no aparezca en vinos de más de 3 bodegas
//     (así «Solar», «Mayor» o «Esencia» no cuentan como marca).
import { claveTexto } from "../../lib/texto.ts";

export interface BodegaMarca {
  id: string;
  nombre: string;
}

/** Palabras de nombres de bodega que no son marca. */
const GENERICAS = new Set(
  (
    "bodegas bodega vinos vino vinedos vinedo familia familiar hermanos hnos grupo hacienda finca fincas pago pagos vina vinas " +
    "castillo casa ribera duero rioja cellers celler adega adegas cooperativa coop sociedad agraria santa santo senorio marques " +
    "conde condesa real gran grandes viticultores viticultors cosecheros explotaciones agricolas agricola vinicola vitivinicola " +
    "compania herederos hdros seleccion selection reserva crianza blanco tinto rosado espumoso cava cavas wines wine cellar " +
    "cellars winery winemakers estate domaine chateau vignobles quinta spain espana ntra nuestra senora virgen limitada " +
    "dominio heredad palacio torre lagar molino monte montes valle vega alto altos tierra tierras cepas"
  ).split(" "),
);

const ARTICULOS = new Set(["el", "la", "los", "las", "lo", "o", "a", "os", "as", "l", "els", "les"]);

/** Lo que puede acompañar a una marca de una palabra sin formar otra marca («Protos Verdejo Roble»). */
const DESCRIPTIVAS = new Set(
  "vino vinos brut nature frizzante semidulce semiseco dulce seco roble barrica joven espumoso aguja lias sobre fermentado y i e magnum".split(" "),
);

const palabras = (s: string) => claveTexto(s).split(" ").filter(Boolean);

export class IndiceMarcas {
  private marcas: { bodega: BodegaMarca; nucleo: string[] }[] = [];
  private fuera: Set<string>;
  private frecuencia: Map<string, number>;

  /**
   * @param bodegas todas las del catálogo (con web o sin ella)
   * @param comunes palabras que nunca son marca: municipios, D.O., uvas
   * @param vinos nombre del vino y bodega de cada vino del catálogo (para medir lo corriente de una palabra)
   */
  constructor(bodegas: BodegaMarca[], comunes: Iterable<string>, vinos: { nombre: string; bodegaId: string }[]) {
    const fuera = new Set(GENERICAS);
    for (const c of comunes) for (const p of palabras(c)) fuera.add(p);
    const porPalabra = new Map<string, Set<string>>();
    for (const v of vinos) {
      for (const p of new Set(palabras(v.nombre))) {
        if (p.length < 6) continue;
        let s = porPalabra.get(p);
        if (!s) porPalabra.set(p, (s = new Set()));
        s.add(v.bodegaId);
      }
    }
    this.frecuencia = new Map([...porPalabra].map(([p, s]) => [p, s.size]));
    this.fuera = fuera;
    for (const b of bodegas) {
      const nucleo = [...new Set(palabras(b.nombre).filter((p) => p.length >= 4 && !fuera.has(p) && !/^\d+$/.test(p)))];
      if (nucleo.length === 0 || !nucleo.some((p) => p.length >= 5)) continue;
      this.marcas.push({ bodega: b, nucleo });
    }
  }

  /** Otra bodega cuya marca lleva el nombre del vino, o null. Nunca la propia ni una que comparta marca con ella. */
  ajena(vino: string, bodegaPropia: BodegaMarca): BodegaMarca | null {
    const enVino = palabras(vino);
    const conjunto = new Set(enVino);
    const iPrimera = enVino.findIndex((p) => !ARTICULOS.has(p));
    const primera = enVino[iPrimera];
    const resto = enVino.slice(iPrimera + 1);
    const soloDescriptivas = resto.every((p) => DESCRIPTIVAS.has(p) || this.fuera.has(p) || /^\d+$/.test(p));
    const propia = new Set(palabras(bodegaPropia.nombre));
    for (const m of this.marcas) {
      if (m.bodega.id === bodegaPropia.id || m.nucleo.some((p) => propia.has(p))) continue;
      if (m.nucleo.length >= 2) {
        if (m.nucleo.every((p) => conjunto.has(p))) return m.bodega;
        continue;
      }
      const p = m.nucleo[0]!;
      if (p.length >= 6 && p === primera && soloDescriptivas && (this.frecuencia.get(p) ?? 0) <= 3) return m.bodega;
    }
    return null;
  }
}
