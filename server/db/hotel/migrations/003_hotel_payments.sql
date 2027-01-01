CREATE TABLE IF NOT EXISTS hotel_payments (
  id BIGSERIAL PRIMARY KEY,
  booking_reference TEXT NOT NULL REFERENCES hotel_bookings(reference),
  provider_reference TEXT,
  amount_centavos INTEGER NOT NULL CHECK (amount_centavos >= 0),
  currency CHAR(3) NOT NULL DEFAULT 'PHP',
  status TEXT NOT NULL,
  reconciliation_status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS hotel_refunds (
  id BIGSERIAL PRIMARY KEY,
  payment_id BIGINT NOT NULL REFERENCES hotel_payments(id),
  provider_reference TEXT,
  amount_centavos INTEGER NOT NULL CHECK (amount_centavos >= 0),
  status TEXT NOT NULL,
  authorised_by TEXT NOT NULL,
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS hotel_payment_exceptions (
  id BIGSERIAL PRIMARY KEY,
  booking_reference TEXT NOT NULL REFERENCES hotel_bookings(reference),
  kind TEXT NOT NULL,
  details TEXT NOT NOT NULL,
  resolved_at TIMESTAMPTZ,
  resolution TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS hotel_payments_booking_idx
  ON hotel_payments (booking_reference);
