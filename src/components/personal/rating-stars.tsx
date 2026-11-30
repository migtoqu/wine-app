import { cn } from "@/lib/cn";

// Valoración de 1 a 5 en solo lectura («★★★★☆»), con el texto para lectores de pantalla.
export function RatingStars({ value, label, className }: { value: number; label: string; className?: string }) {
  return (
    <span role="img" aria-label={label} title={label} className={cn("whitespace-nowrap tracking-tight", className)}>
      <span aria-hidden="true" className="text-accent-soft-fg">
        {"★".repeat(value)}
      </span>
      <span aria-hidden="true" className="text-border-strong">
        {"★".repeat(5 - value)}
      </span>
    </span>
  );
}
