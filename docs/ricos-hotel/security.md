# Rico's Hotel Security and Privacy

This is a portfolio demo. Do not enter real guest, card or identity information.
Fictional data must remain synthetic.

## Implemented

- Integer-centavo money and server-calculated quotes
- Raw webhook signature verification with constant-time checks
- 100 KB JSON body limit
- Missing management-token checks
- Parameterised PostgreSQL repository queries
- Demo outbox instead of real email delivery
- Security response headers
- Explicit static-host 503 and API base URL handling

## Production gaps

The sample does not yet provide real password sessions, CSRF, MFA, server-enforced
roles, secure file uploads or guest-token hashing beyond the repository boundary.
These must be implemented before real use. Legal, privacy and retention text requires
Philippine adviser review under RA 10173.
