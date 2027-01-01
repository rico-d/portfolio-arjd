# Rico's Hotel Credential Rotation Checklist

1. Create a replacement PayMongo test or production webhook secret.
2. Update `PAYMONGO_WEBHOOK_SECRET` in the API secret store and redeploy.
3. Update `PAYMONGO_SECRET_KEY` only in a separate secret-store entry.
4. Keep test and live credentials on separate accounts and environments.
5. Verify webhook delivery, payment retrieval and a refund in test mode.
6. Rotate database credentials and update `HOTEL_DATABASE_URL`.
7. Close old database sessions or revoke the old database role.
8. Rotate Azure publish/deployment credentials and static app tokens.
9. Record actor, reason and date; never commit or log secret values.
