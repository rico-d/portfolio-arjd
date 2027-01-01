# Rico's Hotel ERD

```mermaid
erDiagram
  HOTEL_ROOM_TYPES ||--o{ HOTEL_ROOMS : has
  HOTEL_ROOM_TYPES ||--o{ HOTEL_INVENTORY_DAYS : has
  HOTEL_ROOM_TYPES ||--o{ HOTEL_BOOKINGS : reserved_as
  HOTEL_GUESTS ||--o{ HOTEL_BOOKINGS : makes
  HOTEL_BOOKINGS ||--o{ HOTEL_STATUS_HISTORY : changes
  HOTEL_BOOKINGS ||--o{ HOTEL_PAYMENTS : has
  HOTEL_PAYMENTS ||--o{ HOTEL_REFUNDS : refunds
  HOTEL_BOOKINGS ||--o{ HOTEL_PAYMENT_EXCEPTIONS : has

  HOTEL_ROOM_TYPES {
    text id PK
    text slug UK
    text name
    integer occupancy_limit
    bigint nightly_rate_centavos
  }
  HOTEL_INVENTORY_DAYS {
    text room_type_id PK,FK
    date stay_date PK
    integer total
    integer blocked
    integer held
    integer sold
  }
  HOTEL_BOOKINGS {
    text reference PK
    text room_type_id FK
    uuid guest_id FK
    text status
    date check_in
    date check_out
    jsonb price_snapshot
  }
  HOTEL_PAYMENTS {
    bigint id PK
    text booking_reference FK
    text provider_reference
    integer amount_centavos
    char currency
    text status
  }
  HOTEL_REFUNDS {
    bigint id PK
    bigint payment_id FK
    integer amount_centavos
    text authorised_by
    text reason
  }
```
