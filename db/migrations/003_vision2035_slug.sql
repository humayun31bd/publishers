-- ASCII slug for the Vision 2035 book (Bangla slugs broke /books/{slug} links and QR redirects).
update books set slug = 'vision-2035' where id = 'bc772651-7816-4024-a9c2-3d1544308bb8'
  and not exists (select 1 from books where slug = 'vision-2035');
