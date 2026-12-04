import { Container } from "@/components/layout/container";
import { Skeleton } from "@/components/ui";

// Esqueleto inmediato mientras llega la página de D.O. o de uva.
export default function Loading() {
  return (
    <Container aria-busy className="flex flex-col gap-10 py-8 sm:py-12">
      <div className="flex flex-col gap-4">
        <Skeleton className="h-6 w-24" />
        <Skeleton className="h-12 w-2/3" />
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-14 w-72" />
      </div>
      <Skeleton className="h-20 w-full" />
      <div className="grid gap-3 sm:grid-cols-2">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-36" />
        ))}
      </div>
    </Container>
  );
}
