# Rico's Hotel Payment Integration

The default `HOTEL_PAYMENT_PROVIDER=mock` provider is used for portfolio
demonstrations. It can create, confirm and refund demo payments and exposes
success, failure, timeout, duplicate callback and late-payment outcomes.

`HOTEL_PAYMENT_PROVIDER=paymongo` uses PayMongo test credentials:

- `PAYMONGO_SECRET_KEY`
- `PAYMONGO_WEBHOOK_SECRET`

The webhook endpoint is `/api/hotel/webhooks/paymongo`. It is mounted with
`express.raw({ type: 'application/json' })` before `express.json()` and verifies:

1. `t` timestamp age
2. HMAC-SHA256 of `t + "." + rawBody`
3. `te` test or `li` live signature using a constant-time comparison
4. Unique event IDs for duplicate callbacks

The provider retrieves a payment from PayMongo before reconciliation. Browser
redirects do not confirm reservations. Amount and PHP currency must match the
stored booking snapshot before a server confirms inventory.

Refunds are positive integer-centavo amounts and cannot exceed the captured
payment. Full and partial refunds record actor, reason and reconciliation status.
Late or mismatched payments remain exceptions rather than automatically confirming.
