// Países que leen los certámenes internacionales (Decanter, Concours Mondial): nombre en inglés,
// como lo usan sus filtros, → ISO 3166-1 alfa-2. España entera; del resto, solo los vinos con las
// distinciones más altas (ver lib/premios.ts). «USA» no existe: es «United States».
export const PAISES: Record<string, string> = {
  "Spain": "ES",
  "France": "FR",
  "Italy": "IT",
  "Portugal": "PT",
  "Germany": "DE",
  "Austria": "AT",
  "Greece": "GR",
  "Hungary": "HU",
  "United States": "US",
  "Argentina": "AR",
  "Chile": "CL",
  "Australia": "AU",
  "New Zealand": "NZ",
  "South Africa": "ZA",
};

/** `--paises Spain,France` o «todos» (por defecto, todos los de PAISES). */
export function paisesDe(opcion: string | undefined): string[] {
  const todos = Object.keys(PAISES);
  if (!opcion || opcion === "todos") return todos;
  const pedidos = opcion.split(",").map((x) => x.trim()).filter(Boolean);
  for (const p of pedidos) {
    if (!(p in PAISES)) throw new Error(`--paises: «${p}» no está entre ${todos.join(", ")}`);
  }
  return pedidos;
}

/** Nombre en inglés → ISO, para fuentes que dan el país en texto libre (Wine Spectator…). */
export const ISO_DE_PAIS: Record<string, string> = {
  ...PAISES,
  "USA": "US",
  "Israel": "IL",
  "Lebanon": "LB",
  "Canada": "CA",
  "Uruguay": "UY",
  "Switzerland": "CH",
  "Georgia": "GE",
  "Slovenia": "SI",
  "Croatia": "HR",
  "Mexico": "MX",
  "Brazil": "BR",
  "England": "GB",
  "United Kingdom": "GB",
  "Romania": "RO",
  "Moldova": "MD",
  "Bulgaria": "BG",
  "Turkey": "TR",
  "Japan": "JP",
  "China": "CN",
  "Luxembourg": "LU",
  "Cyprus": "CY",
};
