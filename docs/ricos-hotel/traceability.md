# Rico's Hotel Requirement Traceability

Status values: **Built**, **Simulated**, **Documented only**, or **Not started**.

| Requirement | Final status | Evidence |
|---|---|---|
| WEB-01 public design and navigation | Built | Filipino-inspired responsive shell and accessible navigation |
| WEB-02 public pages and detail pages | Built | Seeded public pages and seeded room-detail routes |
| WEB-03 search and booking preview | Built | Browser mock search, occupancy filtering and itemised PHP quotes |
| WEB-04 secure booking and manage link | Simulated | Browser hold, guest checkout, secure fragment token, confirmation and cancellation demo |
| WEB-05 public enquiries | Simulated | Browser-only demo form; no sending or staff routing |
| WEB-06 metadata and social metadata | Built | Page titles, descriptions, JSON-LD and sitemap |
| WEB-07 editable confirmation templates | Simulated | Demo notification outbox with booking confirmation, failure and cancellation templates |
| RES-01 one inventory | Built | Express/PostgreSQL hotel repository and migration-backed inventory; browser mode remains a demo implementation |
| RES-02 dated inventory and holds | Built | 15-minute browser/API hold behavior, expiry sweep and PostgreSQL lock-based stock reservation |
| RES-03 reservation lifecycle | Simulated | Pure transition table and browser booking lifecycle with immutable quote snapshot |
| RES-04 rates and promotions | Simulated | PHP quote model; statutory benefit and itemised breakdown work without a server or database |
| PAY-01 and PAY-02 | Simulated | Mock and PayMongo test-provider interfaces, server-side verification boundary, signed-webhook handling and refund records; no live account credentials |
| PAY-03 payment exceptions | Simulated | Mock failure, timeout, duplicate callback and late payment outcomes plus exception response queue |
| ADM-01 to ADM-05 | Simulated | Demo role switcher, dashboard, reservations, inventory/rates, reports, CSV export, content, enquiries and audit views |
| DATA-01 database model and recovery | Built | PostgreSQL migrations, ERD, dictionary and backup/restore scripts exist; no restore has been recorded against a real environment |
| SEC-01 to SEC-04 | Simulated | Headers, body limits, webhook verification and parameterised SQL exist; production auth, MFA, CSRF and privacy controls remain documented gaps |
| INT-01 and INT-02 | Documented only | No PMS/channel integrations; interfaces and feasibility/boundaries documented |
| OPS-01 to OPS-04 | Documented only | Health route, runbook, migration/backup/load scripts exist; real load, recovery and accessibility results are not fabricated |
| Acceptance tests 1–7 | Simulated | Focused mock/API/payment tests exist; production acceptance and real PostgreSQL/PayMongo evidence remain environment-dependent |
