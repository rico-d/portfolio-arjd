# Rico's Hotel Data Dictionary

| Table | Purpose | Sensitive fields |
|---|---|---|
| `hotel_room_types` | Published room category, occupancy and PHP nightly rate | None |
| `hotel_rooms` | Physical room assignment | Room number is operationally sensitive |
| `hotel_inventory_days` | Authoritative sold/held/blocked inventory per date | None |
| `hotel_guests` | Minimum synthetic guest contact data | Name, email, phone |
| `hotel_bookings` | Booking reference, dates, immutable quote snapshot and status | Guest reference and management token hash |
| `hotel_status_history` | Append-only reservation lifecycle history | Actor details are not stored until auth is implemented |
| `hotel_payments` | Provider reference, centavo amount, currency and reconciliation | Provider reference |
| `hotel_refunds` | Full/partial refund, actor and reason | Authorised-by identity |
| `hotel_payment_exceptions` | Unmatched, late, timeout and over/under-payment cases | Booking and diagnostic details |
| `hotel_webhook_events` | Unique PayMongo event IDs | Payload hash only |

Money fields use integer centavos. Stay boundaries use `DATE`. Event and audit
timestamps use `TIMESTAMPTZ` and are displayed in `Asia/Manila`.
