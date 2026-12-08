-- Provincia de bodegas españolas sin código postal (las creó un premio o una reseña).
-- Solo casos comprobados: coordenadas y municipio coinciden en la misma provincia,
-- prefijo telefónico, o sede conocida en una D.O. de una sola provincia. La región del
-- premio sola no basta (es la del vino, no la de la sede: Martín Códax tiene vinos de
-- Monterrei y está en Pontevedra). Solo rellena huecos: nunca pisa una provincia puesta.
with asignacion(nombre, codigo) as (values
  -- Coordenadas y municipio en La Rioja (Muro de Aguas y Cenicero, comprobados a mano).
  ('Alegre Valgañón', '26'), ('Arizcuren', '26'), ('Bodegas Campo Viejo', '26'),
  ('Bodegas Domeco de Jarauta', '26'), ('Bodegas Gregorio Martínez', '26'),
  ('Bodegas Martínez Lacuesta', '26'), ('Bodegas Puelles', '26'), ('Bodegas Tomás Amutio', '26'),
  ('Bodegas Tritium', '26'), ('Casa La Rad', '26'), ('Cvne', '26'), ('Fincas de Azabache', '26'),
  ('Heredad Martínez Castillo', '26'), ('Hoplita Historic Vineyards', '26'), ('Navarrsotillo', '26'),
  ('Ojuel', '26'),
  -- Coordenadas en la Ribera del Duero vallisoletana.
  ('Bodegas y Viñedos Tamaral', '47'),
  -- Teléfono 924 (Santa Marta de los Barros).
  ('Bodegas Santa Marta', '06'),
  -- Sede en una D.O. de una sola provincia.
  ('Peique', '24'), ('González Byass', '11'), ('Harveys', '11'), ('Bodegas Nueva Valverde', '28'),
  ('Bodegas Alvear', '14'), ('Celler Masroig', '43'), ('Altavins Viticultors', '43'), ('Hiruzta', '20')
)
update public.bodegas b
   set provincia = p.nombre,
       comunidad = coalesce(b.comunidad, p.comunidad)
  from asignacion a
  join public.provincias p on p.codigo = a.codigo
 where b.nombre = a.nombre
   and b.pais = 'ES'
   and b.provincia is null;
