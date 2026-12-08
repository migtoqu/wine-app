import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

// Maison: versalitas espaciadas, esquinas rectas; el texto del botón nunca pasa de 0.8rem.
const base =
  "inline-flex items-center justify-center gap-2 rounded-control font-medium uppercase tracking-[0.18em] transition-colors duration-200 select-none disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-cta text-cta-fg hover:bg-cta-hover",
  secondary:
    "border border-primary bg-transparent text-primary hover:bg-primary-soft",
  ghost: "text-fg hover:bg-surface-2",
  danger: "bg-danger text-danger-fg hover:bg-danger-hover",
};

// Todas las alturas cumplen el objetivo táctil mínimo de 44px salvo sm (36px, para barras densas).
const sizes: Record<ButtonSize, string> = {
  sm: "h-9 px-3.5 text-[0.68rem]",
  md: "h-11 px-6 text-xs",
  lg: "h-12 px-7 text-[0.8rem]",
};

// Clases de botón reutilizables, p. ej. para un <Link> con aspecto de botón.
export function buttonStyles({
  variant = "primary",
  size = "md",
  className,
}: { variant?: ButtonVariant; size?: ButtonSize; className?: string } = {}) {
  return cn(base, variants[variant], sizes[size], className);
}

type ButtonProps = ComponentProps<"button"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
};

export function Button({
  variant,
  size,
  loading = false,
  className,
  children,
  disabled,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonStyles({ variant, size, className })}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && (
        <span
          aria-hidden
          className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent"
        />
      )}
      {children}
    </button>
  );
}
