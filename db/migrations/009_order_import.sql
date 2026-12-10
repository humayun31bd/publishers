-- Orders imported from Google Sheets / CSV.
alter table preorders drop constraint if exists preorders_source_check;
alter table preorders add constraint preorders_source_check check (source in ('preorder', 'buy_now', 'import'));
-- Stable fingerprint of the source row so re-importing the same sheet never creates duplicates.
alter table preorders add column if not exists import_ref text;
alter table preorders add column if not exists import_batch uuid;
create unique index if not exists preorders_import_ref_uq on preorders (import_ref) where import_ref is not null;

create table if not exists order_imports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete set null,
  source text not null,              -- google_sheet | csv
  sheet_id text,
  mapping jsonb not null,
  total_rows int not null,
  imported int not null,
  skipped int not null,
  failed int not null,
  created_at timestamptz not null default now()
);
