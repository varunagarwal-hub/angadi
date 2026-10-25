-- Namma Angadi: write-behind storage (SPEC §15.2). Run once in the Neon SQL editor.
-- The browser stays the source of truth while someone is working; these tables store inputs and changes,
-- and the engine re-runs locally when a workspace is reopened.

create table if not exists workspaces (
  id            text primary key,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  file_name     text,
  app_version   text,
  input         jsonb not null,      -- normalised applications, territories, stores
  config        jsonb not null,
  overrides     jsonb not null default '{}'::jsonb,
  summary       jsonb                -- counts per status, for metrics
);

create table if not exists events (
  id            bigserial primary key,
  workspace_id  text not null references workspaces(id) on delete cascade,
  at            timestamptz not null default now(),
  kind          text not null,       -- update_app | withdraw | update_terr | add_store | add_app | override | config | undo | toggle_example | ...
  message       text,                -- what the user typed, trimmed to 1000 chars
  payload       jsonb not null,      -- structured change
  status_diff   jsonb                -- [{appId, from, to}]
);
create index if not exists events_ws_idx on events(workspace_id, at);

create table if not exists partner_links (
  token         text primary key,    -- 21 random characters
  workspace_id  text not null references workspaces(id) on delete cascade,
  app_id        text not null,
  view          jsonb not null,      -- only what this partner may see: their decision, plan, training, message
  created_at    timestamptz not null default now()
);
create index if not exists partner_links_ws_idx on partner_links(workspace_id);
