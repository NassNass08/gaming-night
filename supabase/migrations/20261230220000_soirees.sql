-- La Poste de Minuit : à exécuter UNIQUEMENT dans le projet Supabase « gaming-night ».
-- Le script s'arrête sans rien changer s'il trouve les tables d'un autre projet.
begin;

do $$
declare autres text;
begin
  select string_agg(tablename, ', ') into autres
  from pg_tables
  where schemaname = 'public' and tablename not in ('soirees', 'joueurs', 'points', 'actions');
  if autres is not null then
    raise exception 'STOP, mauvais projet : cette base contient déjà %. Rien n''a été modifié.', autres;
  end if;
end $$;

create table if not exists public.soirees (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z]{4}$'),
  version integer not null default 1,
  -- Heure (ms) à laquelle la partie doit avancer. null : elle attend quelqu'un.
  echeance bigint,
  etat jsonb not null,
  cree_le timestamptz not null default now()
);

create table if not exists public.joueurs (
  soiree_id uuid not null references public.soirees (id) on delete cascade,
  siege integer not null,
  nom text not null check (char_length(nom) between 1 and 36),
  -- Empreintes SHA-256 : ni le jeton ni le code de reprise ne sont en base.
  jeton text not null unique,
  reprise text not null,
  retire boolean not null default false,
  vu_le timestamptz not null default now(),
  primary key (soiree_id, siege)
);

create table if not exists public.points (
  id bigint generated always as identity primary key,
  soiree_id uuid not null references public.soirees (id) on delete cascade,
  partie integer not null,
  siege integer not null,
  points integer not null,
  motif text not null,
  cree_le timestamptz not null default now()
);
create index if not exists points_soiree on public.points (soiree_id, partie, id);

-- Un identifiant par action : un double appui ou un renvoi ne compte qu'une fois.
create table if not exists public.actions (
  id uuid primary key,
  soiree_id uuid not null references public.soirees (id) on delete cascade,
  siege integer not null,
  cree_le timestamptz not null default now()
);
create index if not exists actions_soiree on public.actions (soiree_id);

-- RLS sans aucune politique : l'API publique de Supabase ne lit ni n'écrit rien. Seul le serveur du jeu y accède.
alter table public.soirees enable row level security;
alter table public.joueurs enable row level security;
alter table public.points enable row level security;
alter table public.actions enable row level security;
do $$
begin
  if exists (select from pg_roles where rolname = 'anon') then
    revoke all on public.soirees, public.joueurs, public.points, public.actions from anon, authenticated;
  end if;
end $$;

commit;
