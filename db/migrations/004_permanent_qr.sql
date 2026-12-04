-- Chapter QR codes (/q/c/{chapter id}) are printed in books and must never change or break.
-- Database-level guard: chapters of a book that was ever published cannot be deleted, chapter ids
-- cannot change, and an ever-published book cannot be deleted (archive it instead).
create or replace function protect_published_chapters() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then
    if exists (select 1 from books where id = old.book_id and published_at is not null) then
      raise exception 'chapter % belongs to a published book; its QR code is permanent and it cannot be deleted', old.id;
    end if;
    return old;
  end if;
  if new.id <> old.id or new.book_id <> old.book_id then
    raise exception 'chapter id/book cannot change (permanent QR code)';
  end if;
  return new;
end $$;

drop trigger if exists chapters_qr_guard on chapters;
create trigger chapters_qr_guard before delete or update on chapters
  for each row execute function protect_published_chapters();

create or replace function protect_published_books() returns trigger language plpgsql as $$
begin
  if old.published_at is not null then
    raise exception 'book % was published; its QR codes are permanent. Archive it instead of deleting', old.id;
  end if;
  return old;
end $$;

drop trigger if exists books_qr_guard on books;
create trigger books_qr_guard before delete on books
  for each row execute function protect_published_books();
