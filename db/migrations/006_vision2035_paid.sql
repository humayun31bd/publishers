-- "জন আকাঙ্ক্ষার বাংলাদেশ বিনির্মাণের রূপরেখা" (Vision 2035) is a paid, protected book: 400 BDT.
-- Paid books are only readable after purchase via the protected reader (no download, watermark, token-bound pages).
update books set price_minor = 40000, currency = 'BDT', preview_pages = least(preview_pages, 2), updated_at = now()
 where id = 'bc772651-7816-4024-a9c2-3d1544308bb8'
    or slug = 'vision-2035'
    or title like '%জন আকাঙ্ক্ষার বাংলাদেশ%';
