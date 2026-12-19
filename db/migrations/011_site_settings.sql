-- Admin-controlled feature switches for the public site.
create table if not exists site_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references users(id) on delete set null
);

-- Pre-order is OFF by default. Only "Order book" is shown. Admin can turn it on in /admin/settings.
insert into site_settings (key, value) values ('preorder_enabled', 'false'::jsonb) on conflict (key) do nothing;
