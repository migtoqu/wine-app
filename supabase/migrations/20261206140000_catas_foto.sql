-- Diario de catas: una foto por cata (la mesa, las botellas…).
--
-- Reutiliza el bucket privado `cava-fotos` y sus políticas por carpeta de
-- usuario: `<usuario_id>/cata-<aleatorio>.jpg`, en la raíz de su carpeta para
-- que «Borrar mi cuenta» (que vacía esa carpeta) también se las lleve.
alter table public.catas
  add column foto_path text,
  add constraint catas_foto_path_check check (char_length(foto_path) <= 300);
