-- Bodegas de fuera de España y de fuera de las D.O. Hasta ahora todo el catálogo
-- era español (lo traían los consejos reguladores). Los certámenes internacionales
-- (Decanter) dan de alta también las bodegas de los vinos con las distinciones más
-- altas, de aquí o de fuera: hace falta saber de qué país son y de qué región
-- (la que da el certamen: «Burgundy», «Mendoza», «Castilla y León»…).
alter table public.bodegas
  add column pais text not null default 'ES',
  add column region text,
  add constraint bodegas_pais_check check (pais ~ '^[A-Z]{2}$'),
  add constraint bodegas_region_check check (region is null or length(region) between 1 and 120);

create index bodegas_pais_idx on public.bodegas (pais) where pais <> 'ES';

comment on column public.bodegas.pais is 'Código ISO 3166-1 alfa-2 (ES por defecto).';
comment on column public.bodegas.region is 'Región vitícola en texto libre (la del certamen) cuando no hay D.O. del catálogo.';
