# Rico's Hotel API

All endpoints are under `/api/hotel` and are mounted only when
`HOTEL_API_ENABLED=true`.

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Hotel service health |
| POST | `/search` | Validate a stay and return server-calculated quotes |
| POST | `/holds` | Create a 15-minute hold and immutable quote snapshot |
| GET | `/bookings/:reference` | Read a booking using `x-hotel-management-token` |
| POST | `/bookings/:reference/payment` | Process a mock payment outcome |
| POST | `/bookings/:reference/cancel` | Cancel an eligible booking |
| POST | `/bookings/:reference/refunds` | Create a full or partial mock/PayMongo refund |
| POST | `/bookings/:reference/exceptions` | Record a payment exception |

The API uses integer PHP centavos and `DATE` stay values. Payment and booking state
are separate concepts and this phase does not confirm real payments.

PostgreSQL holds lock inventory rows in `room_type_id, stay_date` order, update held
stock only when all stay nights can be reserved, and roll back the transaction otherwise.
