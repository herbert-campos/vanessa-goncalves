DROP POLICY IF EXISTS "anyone can create booking" ON public.bookings;
CREATE POLICY "anyone can create booking" ON public.bookings FOR INSERT TO anon, authenticated
WITH CHECK (
  status = 'pendente'
  AND channel IN ('online','ia')
  AND char_length(client_name) BETWEEN 1 AND 120
  AND char_length(phone) BETWEEN 8 AND 30
  AND char_length(service) BETWEEN 1 AND 120
  AND (variant IS NULL OR char_length(variant) <= 200)
  AND (notes IS NULL OR char_length(notes) <= 2000)
  AND price >= 0 AND price <= 10000
  AND duration_min BETWEEN 15 AND 720
  AND booking_date >= CURRENT_DATE - 1
  AND booking_time ~ '^[0-2][0-9]:[0-5][0-9]$'
  AND (photo_path IS NULL OR photo_path ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}/[0-9a-f-]{36}\.[a-z0-9]{1,5}$')
);
DROP POLICY IF EXISTS "anyone can upload hair photos" ON storage.objects;
CREATE POLICY "anyone can upload hair photos" ON storage.objects FOR INSERT TO anon, authenticated
WITH CHECK (
  bucket_id = 'vanessa-photos'
  AND name ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}/[0-9a-f-]{36}\.[a-z0-9]{1,5}$'
);