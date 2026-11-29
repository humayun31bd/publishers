-- 002: RBAC roles, publishers, user status, audit log
alter type user_role add value if not exists 'editor';
alter type user_role add value if not exists 'publisher';

alter table users add column if not exists active boolean not null default true;
alter table users add column if not exists last_login_at timestamptz;

create table if not exists publishers (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  logo_url text,
  description text,
  email text,
  phone text,
  website text,
  address text,
  verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table users add column if not exists publisher_id uuid references publishers(id) on delete set null;
alter table books add column if not exists publisher_id uuid references publishers(id) on delete set null;
create index if not exists books_publisher_idx on books(publisher_id);

create table if not exists audit_log (
  id bigserial primary key,
  user_id uuid references users(id) on delete set null,
  action text not null,
  entity text not null,
  entity_id text,
  data jsonb,
  created_at timestamptz not null default now()
);
create index if not exists audit_entity_idx on audit_log(entity, entity_id);

-- Default house publisher; attach existing books that have none.
insert into publishers (slug, name, verified, email, website)
values ('argg-publications', 'ARGG Publications', true, 'support@arggbd.com', 'https://arggbd.com')
on conflict (slug) do nothing;
update books set publisher_id = (select id from publishers where slug = 'argg-publications') where publisher_id is null;
