-- ARGG Publications schema (plain PostgreSQL 14+). Idempotent-ish: run once via `npm run db:migrate`.
create extension if not exists pgcrypto;

do $$ begin create type user_role as enum ('reader','author','admin'); exception when duplicate_object then null; end $$;
do $$ begin create type book_status as enum ('draft','review','published','archived'); exception when duplicate_object then null; end $$;
do $$ begin create type order_status as enum ('pending','paid','failed','cancelled','refunded'); exception when duplicate_object then null; end $$;

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  password_hash text not null,
  full_name text,
  phone text,
  role user_role not null default 'reader',
  created_at timestamptz not null default now()
);

create table if not exists authors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references users(id) on delete set null,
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
  socials jsonb not null default '{}'::jsonb,
  genres text[] not null default '{}',
  awards jsonb not null default '[]'::jsonb,
  education jsonb not null default '[]'::jsonb,
  verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists categories (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  name_bn text
);

create table if not exists books (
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
  content_hash text,
  signature text,
  signed_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists books_author_idx on books(author_id);
create index if not exists books_status_idx on books(status);

create table if not exists chapters (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references books(id) on delete cascade,
  position integer not null,
  title text not null,
  pages jsonb not null default '[]'::jsonb,
  content_hash text,
  signature text,
  created_at timestamptz not null default now(),
  unique (book_id, position)
);

create table if not exists comments (
  id uuid primary key default gen_random_uuid(),
  chapter_id uuid not null references chapters(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  parent_id uuid references comments(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists comments_chapter_idx on comments(chapter_id, created_at);

create table if not exists cart_items (
  user_id uuid not null references users(id) on delete cascade,
  book_id uuid not null references books(id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (user_id, book_id)
);

create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id),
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

create table if not exists order_items (
  order_id uuid not null references orders(id) on delete cascade,
  book_id uuid not null references books(id),
  price_minor integer not null,
  primary key (order_id, book_id)
);

create table if not exists purchases (
  user_id uuid not null references users(id) on delete cascade,
  book_id uuid not null references books(id) on delete cascade,
  order_id uuid references orders(id),
  license_code text not null default encode(gen_random_bytes(8),'hex'),
  created_at timestamptz not null default now(),
  primary key (user_id, book_id)
);

create table if not exists reading_progress (
  user_id uuid not null references users(id) on delete cascade,
  book_id uuid not null references books(id) on delete cascade,
  page integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, book_id)
);

create table if not exists reader_access_log (
  id bigserial primary key,
  user_id uuid,
  book_id uuid,
  page integer,
  ip text,
  created_at timestamptz not null default now()
);
create index if not exists ral_user_idx on reader_access_log(user_id, created_at);

create table if not exists support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id),
  email text,
  subject text,
  transcript jsonb not null default '[]'::jsonb,
  status text not null default 'open',
  created_at timestamptz not null default now()
);

create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now());
