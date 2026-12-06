-- Guest orders (no login) with manual payment, staff payment confirmation and courier delivery.
-- Builds on the public pre-order table: every "Buy now" and pre-order lands here.
alter table preorders add column if not exists unit_price_minor int not null default 0;
alter table preorders add column if not exists total_minor int not null default 0;
alter table preorders add column if not exists paid_minor int not null default 0;
alter table preorders add column if not exists payment_method text check (payment_method in ('bank', 'bkash', 'nagad', 'cash', 'cod', 'other'));
alter table preorders add column if not exists payment_ref text;
alter table preorders add column if not exists paid_at timestamptz;
alter table preorders add column if not exists paid_by uuid references users(id) on delete set null;
alter table preorders add column if not exists source text not null default 'preorder' check (source in ('preorder', 'buy_now'));
alter table preorders drop constraint if exists preorders_payment_status_check;
alter table preorders add constraint preorders_payment_status_check check (payment_status in ('unpaid', 'partial', 'paid', 'refunded'));

alter table preorders add column if not exists delivery_status text not null default 'pending'
  check (delivery_status in ('pending', 'not_required', 'booked', 'in_transit', 'delivered', 'returned', 'cancelled'));
alter table preorders add column if not exists courier text;                -- steadfast | redx | manual:<name>
alter table preorders add column if not exists courier_consignment_id text;
alter table preorders add column if not exists tracking_code text;
alter table preorders add column if not exists courier_status text;          -- raw status from the courier
alter table preorders add column if not exists cod_minor int not null default 0;
alter table preorders add column if not exists courier_response jsonb;
alter table preorders add column if not exists booked_at timestamptz;
alter table preorders add column if not exists delivered_at timestamptz;
alter table preorders add column if not exists updated_at timestamptz not null default now();

-- eBook-only orders never need a courier.
update preorders set delivery_status = 'not_required' where format = 'ebook' and delivery_status = 'pending';
-- Fill prices for existing rows from the book price.
update preorders p set unit_price_minor = b.price_minor, total_minor = b.price_minor * p.quantity
  from books b where b.id = p.book_id and p.total_minor = 0;

create index if not exists preorders_status_idx on preorders (payment_status, delivery_status);
create unique index if not exists preorders_consignment_uq on preorders (courier, courier_consignment_id) where courier_consignment_id is not null;

-- Every staff action on an order, for accountability.
create table if not exists order_events (
  id bigserial primary key,
  order_id uuid not null references preorders(id) on delete cascade,
  actor_id uuid references users(id) on delete set null,
  action text not null,
  data jsonb,
  created_at timestamptz not null default now()
);
create index if not exists order_events_order_idx on order_events (order_id, created_at);

-- Digital copies: a paid buyer gets a reader account + purchase, and a private access link
-- that staff send by email or WhatsApp. Opening the link signs them in and opens the book.
alter table preorders add column if not exists reader_user_id uuid references users(id) on delete set null;
alter table preorders add column if not exists digital_sent_at timestamptz;
alter table preorders add column if not exists digital_sent_via text;
create table if not exists digital_access_links (
  token_hash text primary key,                      -- sha256 of the token; the raw token is only in the link
  order_id uuid not null references preorders(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  book_id uuid not null references books(id) on delete cascade,
  expires_at timestamptz not null,
  uses int not null default 0,
  last_used_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists digital_access_order_idx on digital_access_links (order_id);
