import pg from 'pg';
const c = new pg.Client('postgres://postgres:1234@localhost:5432/argg_publications');
await c.connect();
const r = await c.query(`select b.title, b.price_minor, b.page_count, ch.position, jsonb_array_length(ch.pages) np, length(ch.pages::text) len, left(ch.pages->>0, 100) s
  from books b join chapters ch on ch.book_id = b.id where b.slug <> 'nodir-dhare' order by b.created_at, ch.position`);
console.table(r.rows);
await c.end();
