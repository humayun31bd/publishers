-- Separate printed-copy price from the ebook price.
-- books.price_minor       = ebook (online protected reader / cart / checkout) price.
-- books.print_price_minor = printed copy price (preorder, buy-now order, sheet import). Falls back to price_minor when null.
alter table books add column if not exists print_price_minor integer check (print_price_minor >= 0);

-- "জন আকাঙ্ক্ষার বাংলাদেশ বিনির্মাণের রূপরেখা": printed copy 400 BDT, ebook 200 BDT.
update books set print_price_minor = 40000, price_minor = 20000, currency = 'BDT', updated_at = now()
 where id = 'bc772651-7816-4024-a9c2-3d1544308bb8'
    or slug = 'vision-2035'
    or title like '%জন আকাঙ্ক্ষার বাংলাদেশ%';
