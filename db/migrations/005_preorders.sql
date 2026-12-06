-- Book pre-orders captured from the public front page (no login required).
create table if not exists preorders (
  id uuid primary key default gen_random_uuid(),
  book_id uuid references books(id) on delete set null,
  book_title text not null,
  full_name text not null,
  phone text not null,
  email text,
  quantity int not null default 1 check (quantity between 1 and 100),
  format text not null default 'print' check (format in ('print', 'ebook', 'both')),
  district text,
  address text,
  note text,
  status text not null default 'new' check (status in ('new', 'contacted', 'confirmed', 'cancelled', 'fulfilled')),
  ip text,
  created_at timestamptz not null default now()
);
create index if not exists preorders_created_idx on preorders (created_at desc);
create index if not exists preorders_book_idx on preorders (book_id);
