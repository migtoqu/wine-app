// Confirmación de «Borrar mi cuenta»: hay que escribir la palabra exacta del
// idioma de la página (o la del otro, por si se cambió de idioma a medias).
export const PALABRAS_BORRAR = ["BORRAR", "DELETE"] as const;

export function confirmaBorrado(value: unknown): boolean {
  return typeof value === "string" && (PALABRAS_BORRAR as readonly string[]).includes(value.trim());
}
