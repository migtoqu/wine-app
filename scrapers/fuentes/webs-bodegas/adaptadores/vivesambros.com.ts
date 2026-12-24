import type { AdaptadorSitio, ParcialProducto } from "./tipos.ts";

const NOMBRES: Record<string, string> = {
  "vino-tinto-crianza-tuit-barrica": "Tuït Crianza", "vino-tinto-aida": "Aïda Tinto", "vino-blanco-jujol-barrica": "Jujol Blanco", "vino-blanco-naif-amfora": "Naïf",
  "vino-blanco-ishii-afrutado": "Ishii", "vino-blanco-aida-vina-vieja": "Aïda Blanco", "ancestral-100-moscatel": "Vives Ambròs Ancestral Moscatel",
  "cava-jujol-gran-reserva-sin-cofre-madera": "Vives Ambròs Jujol Gran Reserva",
  "cava-xarel-lo-vermell-gran-reserva": "Vives Ambròs Xarel·lo Vermell Gran Reserva", "cava-rosado-reserva": "Vives Ambròs Rosado Reserva",
  "cava-tradicio-gran-reserva": "Vives Ambròs Tradició Gran Reserva", "cava-gran-reserva-brut-nature": "Vives Ambròs Brut Nature Gran Reserva", "cava-brut-reserva": "Vives Ambròs Brut Reserva",
};

/** Los tranquilos se presentan (y ganan) en el concurso de la D.O. Tarragona; el ancestral no es cava. */
export function vinoVivesAmbros(url: string, _nombre: string): ParcialProducto {
  const ruta = url.replace(/\/+$/, "").split("/").pop()!;
  const cava = /^cava-/.test(ruta);
  const p: ParcialProducto = {
    nombre: NOMBRES[ruta] ?? "",
    tipo: cava || /ancestral/.test(ruta) ? "espumoso" : /tinto/.test(ruta) ? "tinto" : "blanco",
    denominacion: cava ? "D.O. Cava" : /ancestral/.test(ruta) ? "Vino de España" : "D.O. Tarragona",
  };
  return p;
}

const adaptador: AdaptadorSitio = {
  dominios: ["vivesambros.com"],
  version: 1,
  modo: "completa",
  notas: "Cobertura 2026-12-24. Solo las fichas en español; faltaban los seis vinos tranquilos. Fuera packs, cajas y vales.",
  rutas: { patronFicha: /\/es\/producto\/(?:vino-|cava-|ancestral-)[a-z0-9-]+\/?$/, excluir: /con-tu-etiqueta|con-cofre/ },
  evidenciasMin: 0,
  // «Cofre» no pasa el filtro de la tienda: el Jujol se lee en su página (sin el cofre, que encarece la misma botella).
  extraerVino: (f) => (/jujol-gran-reserva-sin-cofre/.test(f.url) ? vinoVivesAmbros(f.url, f.vino.nombre) : { nombre: "" }),
  extraerProducto: (p) => vinoVivesAmbros(p.url, p.vino.nombre),
  minimoVinos: 12,
};

export default adaptador;
