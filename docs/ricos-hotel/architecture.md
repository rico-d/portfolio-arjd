# Rico's Hotel Architecture

## Phase 3 boundary

The booking lifecycle is a browser-mock implementation shared through `HotelService`.
It creates a 15-minute hold, stores an immutable quote snapshot, records state history,
supports success/failure/timeout payment outcomes, generates a demo manage link and
places booking notifications in an in-memory outbox.

This phase does **not** provide database inventory, real authentication, real payment,
server-side guest identity, or browser-token cryptographic storage. A manage link uses a
long random demo token in the URL fragment; production access must use a server-only token
hash and an explicit secure-link/header flow.

## Phase 4 boundary

The admin route at `/ricos-hotel/admin` is a browser-only role-switcher demo.
It provides dashboard metrics, reservation search, room blocks and rate labels,
CSV export, content revisions, enquiry status, and an append-only styled audit view.
Role visibility is filtered in the UI and must later be duplicated as server-side
authorization. No shared-account authentication or database writes exist in this phase.

## Phase 5 boundary

Phase 5 adds a CommonJS Express hotel router behind `HOTEL_API_ENABLED=true`.
The service exposes `/api/hotel/health`, search, hold, secure booking access,
payment-outcome and cancellation endpoints. It has its own safe error handler.

PostgreSQL support uses `HOTEL_DATABASE_URL`, `pg`, numbered SQL migrations and
transactional `FOR UPDATE` inventory reservations. The migration command is
`npm --prefix server run migrate:hotel`. Real PostgreSQL integration tests run only
when `HOTEL_TEST_DATABASE_URL` is set and are explicitly skipped otherwise.

The frontend `VITE_HOTEL_API=true` mode uses `VITE_HOTEL_API_BASE_URL` and the
`HotelService` API implementation. Mock mode remains the default.

## Phase 6 boundary

Phase 6 adds a `PaymentProvider` abstraction with mock and PayMongo test
implementations. The mock provider exercises success, failure, timeout,
duplicate callback and late-payment cases. PayMongo webhook handling uses raw
body parsing and signature verification before JSON parsing.

No real account credentials are committed or required. A live PayMongo account,
payment capture UI and server-side payment reconciliation remain configured
for test credentials only.

## Phase 1 boundary

Phase 1 is a browser-only public website shell. It uses:

- a lazy-loaded route at `/ricos-hotel/*`
- React Router nested routes for public pages and room details
- route-scoped SCSS
- one central hotel configuration module
- seed content records for rooms and public pages
- in-memory simulated enquiry forms

There is no inventory, booking lifecycle, database, authentication, payment or notification
processing in this phase. The demo notice is rendered by the public layout.

## Locale and presentation

The hotel is fictional and Philippine-focused. Hotel name, PHP currency, `en-PH` locale,
`Asia/Manila` timezone, `+63` phone format, VAT and service-charge placeholders are centralised
in `src/components/RicosHotel/config.ts`.

Public illustrations are local SVG assets under `public/ricos-hotel/`. The typed image map
provides source, alt text and dimensions. Components do not duplicate image metadata.

## Later layers

The planned architecture keeps public and administrative work behind `HotelService`
implementations. The browser mock will remain usable by default, while API mode will use Express
and PostgreSQL.

Price and availability rules will live in pure domain modules. Reservation state transitions,
inventory holds and payment reconciliation will run on the server in API mode. The public shell
must not calculate an authoritative room total.
