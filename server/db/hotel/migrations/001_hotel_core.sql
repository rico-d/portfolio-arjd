CREATE TABLE IF NOT EXISTS hotel_room_types (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  occupancy_limit INTEGER NOT NULL CHECK (occupancy_limit > 0),
  nightly_rate_centavos BIGINT NOT NULL CHECK (nightly_rate_centavos >= 0),
  cancellation_terms TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS hotel_rooms (
  id TEXT PRIMARY KEY,
  room_type_id TEXT NOT NULL REFERENCES hotel_room_types(id),
  room_number TEXT UNIQUE NOT NULL,
  out_of_service BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS hotel_inventory_days (
  room_type_id TEXT NOT NULL REFERENCES hotel_room_types(id),
  stay_date DATE NOT NULL,
  total INTEGER NOT NULL CHECK (total >= 0),
  blocked INTEGER NOT NULL DEFAULT 0 CHECK (blocked >= 0),
  held INTEGER NOT NULL DEFAULT 0 CHECK (held >= 0),
  sold INTEGER NOT NULL DEFAULT 0 CHECK (sold >= 0),
  PRIMARY KEY (room_type_id, stay_date),
  CHECK (blocked + held + sold <= total)
);

CREATE TABLE IF NOT EXISTS hotel_guests (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS hotel_bookings (
  reference TEXT PRIMARY KEY,
  room_type_id TEXT NOT NULL REFERENCES hotel_room_types(id),
  guest_id UUID REFERENCES hotel_guests(id),
  status TEXT NOT NULL,
  check_in DATE NOT NULL,
  check_out DATE NOT NULL,
  room_quantity INTEGER NOT NULL CHECK (room_quantity > 0),
  adults INTEGER NOT NULL CHECK (adults > 0),
  children INTEGER NOT NULL CHECK (children >= 0),
  price_snapshot JSONB NOT NULL,
  hold_expires_at TIMESTAMPTZ,
  management_token_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS hotel_status_history (
  id BIGSERIAL PRIMARY KEY,
  booking_reference TEXT NOT NULL REFERENCES hotel_bookings(reference),
  status TEXT NOT NULL,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS hotel_webhook_events (
  event_id TEXT PRIMARY KEY,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  payload_hash TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS hotel_inventory_stay_date_idx
  ON hotel_inventory_days (stay_date);
CREATE INDEX IF NOT EXISTS hotel_bookings_guest_idx
  ON hotel_bookings (guest_id);
