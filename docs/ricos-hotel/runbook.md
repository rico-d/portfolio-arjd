# Rico's Hotel Production Runbook

## Staging and production

The frontend is deployed to Azure Static Web Apps. API calls require a separate
Azure App Service or container. Set `VITE_HOTEL_API=true` and
`VITE_HOTEL_API_BASE_URL` at frontend build time.

Set `HOTEL_API_ENABLED=true`, `HOTEL_DATABASE_URL`,
`HOTEL_PAYMENT_PROVIDER`, and PayMongo variables only in the API environment.

## Deploy

1. Run lint, build, frontend tests and server tests.
2. Apply `npm --prefix server run migrate:hotel`.
3. Deploy the backend.
4. Verify `GET /api/hotel/health`.
5. Deploy the frontend and verify `/ricos-hotel`.
6. Verify webhook and one PayMongo test payment.

## Rollback

1. Restore the previous backend artifact.
2. Keep the frontend pointing to the compatible API base.
3. Do not roll back migrations that may contain new data.
4. Restore a database only from a verified backup and after pausing writes.

## Incident recovery

- PayMongo outage: keep payments in pending/exception state; do not confirm.
- Expired hold: scheduled sweep releases inventory.
- Duplicate webhook: event ID is harmless and must not change stock twice.
- Under/over payment: move to exception queue and reconcile manually.
