INSERT INTO hotel_room_types (id, slug, name, occupancy_limit, nightly_rate_centavos, cancellation_terms)
VALUES
  ('deluxe', 'deluxe-room', 'Deluxe Room', 2, 780000, 'Free cancellation up to 48 hours before arrival.'),
  ('family', 'family-room', 'Family Room', 4, 980000, 'Free cancellation up to 72 hours before arrival.'),
  ('suite', 'sea-suite', 'Suite', 3, 1450000, 'Free cancellation up to seven days before arrival.')
ON CONFLICT (id) DO NOTHING;

INSERT INTO hotel_rooms (id, room_type_id, room_number)
VALUES
  ('deluxe-1', 'deluxe', 'D101'), ('deluxe-2', 'deluxe', 'D102'),
  ('deluxe-3', 'deluxe', 'D103'), ('deluxe-4', 'deluxe', 'D104'), ('deluxe-5', 'deluxe', 'D105'),
  ('family-1', 'family', 'F201'), ('family-2', 'family', 'F202'), ('family-3', 'family', 'F203'),
  ('suite-1', 'suite', 'S301'), ('suite-2', 'suite', 'S302')
ON CONFLICT (id) DO NOTHING;

INSERT INTO hotel_inventory_days (room_type_id, stay_date, total)
SELECT room_type_id, stay_date::date, total
FROM (
  SELECT 'deluxe' AS room_type_id, gs AS stay_date, 5 AS total
  FROM generate_series(CURRENT_DATE, CURRENT_DATE + INTERVAL '365 days', '1 day') gs
  UNION ALL
  SELECT 'family', gs, 3
  FROM generate_series(CURRENT_DATE, CURRENT_DATE + INTERVAL '365 days', '1 day') gs
  UNION ALL
  SELECT 'suite', gs, 2
  FROM generate_series(CURRENT_DATE, CURRENT_DATE + INTERVAL '365 days', '1 day') gs
) seeded
ON CONFLICT (room_type_id, stay_date) DO NOTHING;
