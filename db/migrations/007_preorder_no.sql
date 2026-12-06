-- Human-friendly pre-order numbers (shown to customer as e.g. PO-100001).
create sequence if not exists preorder_no_seq start 100001;
alter table preorders add column if not exists order_no bigint unique default nextval('preorder_no_seq');
update preorders set order_no = nextval('preorder_no_seq') where order_no is null;
alter table preorders alter column order_no set not null;
alter table preorders add column if not exists payment_status text not null default 'unpaid' check (payment_status in ('unpaid', 'paid', 'refunded'));
