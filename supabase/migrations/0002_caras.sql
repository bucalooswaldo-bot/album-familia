-- Álbum de la familia: caras y personas (reconocimiento hecho en el navegador)

alter table public.fotos add column if not exists caras_analizadas boolean not null default false;
create index if not exists fotos_sin_analizar_idx on public.fotos (created_at) where not caras_analizadas;

create table if not exists public.personas (
  id              uuid primary key default gen_random_uuid(),
  nombre          text not null check (length(trim(nombre)) between 1 and 100),
  portada_cara_id uuid,
  created_at      timestamptz not null default now()
);

create table if not exists public.caras (
  id         uuid primary key default gen_random_uuid(),
  foto_id    uuid not null references public.fotos(id) on delete cascade,
  persona_id uuid references public.personas(id) on delete set null,
  x real not null, y real not null, w real not null, h real not null, -- posición relativa (0–1) en la foto
  descriptor text not null,             -- huella de la cara (128 números, codificados)
  ruta_mini  text,                      -- recorte pequeño de la cara en el almacén
  confirmada boolean not null default false,
  descartada boolean not null default false,
  no_es      uuid[] not null default '{}', -- personas que alguien dijo que NO es
  created_at timestamptz not null default now()
);

alter table public.personas drop constraint if exists personas_portada_fk;
alter table public.personas add constraint personas_portada_fk
  foreign key (portada_cara_id) references public.caras(id) on delete set null;

create index if not exists caras_foto_idx on public.caras (foto_id);
create index if not exists caras_persona_idx on public.caras (persona_id);
create index if not exists personas_portada_idx on public.personas (portada_cara_id);

alter table public.personas enable row level security;
alter table public.caras    enable row level security;
revoke all on public.personas, public.caras from anon, public;
grant select, insert, update, delete on public.personas, public.caras to authenticated;

drop policy if exists "La familia gestiona las personas" on public.personas;
create policy "La familia gestiona las personas" on public.personas
  for all to authenticated using ((select public.es_familia())) with check ((select public.es_familia()));
drop policy if exists "La familia gestiona las caras" on public.caras;
create policy "La familia gestiona las caras" on public.caras
  for all to authenticated using ((select public.es_familia())) with check ((select public.es_familia()));

create or replace view public.personas_resumen with (security_invoker = true) as
select
  p.id, p.nombre, p.portada_cara_id, p.created_at,
  count(c.id) filter (where c.confirmada)::int as num_caras,
  count(distinct c.foto_id) filter (where c.confirmada)::int as num_fotos,
  coalesce(pc.ruta_mini, (
    select c2.ruta_mini from public.caras c2
    where c2.persona_id = p.id and c2.confirmada
    order by c2.created_at desc limit 1
  )) as portada_mini
from public.personas p
left join public.caras c on c.persona_id = p.id
left join public.caras pc on pc.id = p.portada_cara_id
group by p.id, pc.ruta_mini;

revoke all on public.personas_resumen from anon, public;
grant select on public.personas_resumen to authenticated;
