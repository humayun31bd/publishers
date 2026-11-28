-- ARGG Publications core schema
create extension if not exists pgcrypto;

create type user_role as enum ('reader','author','admin');
create type book_status as enum ('draft','review','published','archived');
create type order_status as enum ('pending','paid','failed','cancelled','refunded');

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  phone text,
  role user_role not null default 'reader',
  created_at timestamptz not null default now()
);

create table authors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references profiles(id) on delete set null,
  slug text unique not null,
  pen_name text not null,
  full_name text,
  photo_url text,
  cover_url text,
  bio text,
  biography_long text,
  date_of_birth date,
  nationality text,
  location text,
  email text,
  phone text,
  website text,
  socials jsonb not null default '{}'::jsonb,       -- {facebook, x, linkedin, youtube}
  genres text[] not null default '{}',
  awards jsonb not null default '[]'::jsonb,         -- [{title, year}]
  education jsonb not null default '[]'::jsonb,
  verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table categories (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  name_bn text
);

create table books (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references authors(id) on delete restrict,
  category_id uuid references categories(id),
  slug text unique not null,
  title text not null,
  subtitle text,
  description text,
  language text not null default 'bn',
  isbn text,
  cover_url text,
  price_minor integer not null default 0 check (price_minor >= 0),
  currency text not null default 'BDT',
  preview_pages integer not null default 2,
  page_count integer not null default 0,
  status book_status not null default 'draft',
  content_hash text,           -- sha256 over ordered chapter hashes
  signature text,              -- ed25519 base64
  signed_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on books(author_id);
create index on books(status);

create table chapters (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references books(id) on delete cascade,
  position integer not null,
  title text not null,
  pages jsonb not null default '[]'::jsonb,   -- array of page strings (PRIVATE)
  content_hash text,
  signature text,
  created_at timestamptz not null default now(),
  unique (book_id, position)
);

create table comments (
  id uuid primary key default gen_random_uuid(),
  chapter_id uuid not null references chapters(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  parent_id uuid references comments(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index on comments(chapter_id, created_at);

create table cart_items (
  user_id uuid not null references profiles(id) on delete cascade,
  book_id uuid not null references books(id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (user_id, book_id)
);

create table orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id),
  tran_id text unique not null,
  amount_minor integer not null,
  currency text not null default 'BDT',
  status order_status not null default 'pending',
  gateway text not null default 'sslcommerz',
  val_id text,
  gateway_payload jsonb,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

create table order_items (
  order_id uuid not null references orders(id) on delete cascade,
  book_id uuid not null references books(id),
  price_minor integer not null,
  primary key (order_id, book_id)
);

create table purchases (
  user_id uuid not null references profiles(id) on delete cascade,
  book_id uuid not null references books(id) on delete cascade,
  order_id uuid references orders(id),
  license_code text not null default encode(gen_random_bytes(8),'hex'),
  created_at timestamptz not null default now(),
  primary key (user_id, book_id)
);

create table reading_progress (
  user_id uuid not null references profiles(id) on delete cascade,
  book_id uuid not null references books(id) on delete cascade,
  page integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, book_id)
);

create table reader_access_log (
  id bigserial primary key,
  user_id uuid,
  book_id uuid,
  page integer,
  ip text,
  created_at timestamptz not null default now()
);
create index on reader_access_log(user_id, created_at);

create table support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id),
  email text,
  subject text,
  transcript jsonb not null default '[]'::jsonb,
  status text not null default 'open',
  created_at timestamptz not null default now()
);

-- auto profile
create or replace function handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles(id, email, full_name) values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name',''))
  on conflict do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- RLS: public catalogue, private content. Page content is only served by the server (service role) after entitlement checks.
alter table profiles enable row level security;
alter table authors enable row level security;
alter table categories enable row level security;
alter table books enable row level security;
alter table chapters enable row level security;
alter table comments enable row level security;
alter table cart_items enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;
alter table purchases enable row level security;
alter table reading_progress enable row level security;
alter table reader_access_log enable row level security;
alter table support_tickets enable row level security;

create policy "own profile" on profiles for select using (auth.uid() = id);
create policy "own profile update" on profiles for update using (auth.uid() = id) with check (role = (select role from profiles where id = auth.uid()));
create policy "authors public" on authors for select using (true);
create policy "author edits self" on authors for update using (user_id = auth.uid());
create policy "categories public" on categories for select using (true);
create policy "published books public" on books for select using (status = 'published' or author_id in (select id from authors where user_id = auth.uid()));
-- chapters: NO select policy for anon/auth -> content never leaves DB except via server API
create policy "comments public read" on comments for select using (not hidden);
create policy "comments insert own" on comments for insert with check (user_id = auth.uid());
create policy "comments delete own" on comments for delete using (user_id = auth.uid());
create policy "cart own" on cart_items for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "orders own" on orders for select using (user_id = auth.uid());
create policy "purchases own" on purchases for select using (user_id = auth.uid());
create policy "progress own" on reading_progress for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- public view of chapter metadata (no pages)
create view chapter_toc with (security_invoker = false) as
  select c.id, c.book_id, c.position, c.title, jsonb_array_length(c.pages) as page_count, c.content_hash, c.signature
  from chapters c join books b on b.id = c.book_id where b.status = 'published';
grant select on chapter_toc to anon, authenticated;

insert into storage.buckets (id, name, public) values ('covers','covers', true), ('author-photos','author-photos', true), ('manuscripts','manuscripts', false)
on conflict do nothing;
