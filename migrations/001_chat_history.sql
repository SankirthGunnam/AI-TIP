create table if not exists chats (
  id uuid primary key,
  owner_sub text not null,
  title text not null,
  model text not null default 'gpt-4o',
  project_input jsonb,
  plan jsonb,
  messages jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists chats_owner_updated_idx
  on chats (owner_sub, updated_at desc);
