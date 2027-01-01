# Rico Portfolio App

A full-stack portfolio built with React, TypeScript, Vite, Material UI, Node.js, Express, and MongoDB. It showcases application demos and a professional developer profile.

## Portfolio Samples

### 1. Worker Management System

A full CRUD worker-management dashboard with sorting, filtering, pagination, and real-time API-backed updates.

- React + TypeScript
- Material UI tables and dialogs
- Express REST API
- MongoDB or MongoDB Memory Server

![Worker Management snapshot](public/screenshots/worker-management.png)

Open locally: `/tables`

### 2. Full-Stack E-Commerce Platform

A complete e-commerce demo with a product catalog, shopping cart, checkout, customer dashboard, inventory management, order administration, delivery tracking, and role-based screens.

- React + Redux Toolkit
- Material UI
- Stripe-ready checkout structure
- Product, order, customer, inventory, and delivery workflows
- Express + MongoDB REST API

![E-Commerce snapshot](public/screenshots/ecommerce.png)

Open locally: `/ecommerce`

### 3. Loan Origination & Approval

A fintech-style loan workflow demo with dark, role-based interfaces and a maker-checker approval process.

- Applicant, LoanOfficer, Underwriter, Approver, and Admin demo roles
- Application creation and submission
- Document verification and return reasons
- Underwriting recommendations
- Approver and decline decisions
- Debt-to-income risk flagging
- Simulated disbursement
- Append-only audit history
- Integer minor-unit money storage and UTC timestamps

#### Demo role capabilities

- **Applicant (Avery Applicant)** — Creates and submits applications, edits or deletes an own Draft, withdraws an application with confirmation, uploads documents, replies to information requests, and resubmits.
- **Loan Officer (Morgan Officer)** — Searches and filters the work queue, claims or releases applications, checks completeness, requests information, returns applications with reasons, adds internal notes, and performs simulated disbursement.
- **Underwriter (Uma Underwriter)** — Reviews the fixed-rule risk panel and recommends approval, decline, or approval with conditions, with rationale and a send-back action.
- **Approvers (Casey Approver and Jordan Approver)** — Review the complete packet, approve or decline with maker-checker separation, handle approval limits and second approvals, and clear tracked conditions.
- **Admin (Robin Admin)** — Updates loan settings, views filtered audit history with CSV export, monitors dashboard metrics, filters by status, and resets demo data.

These are selectable demo identities, not real user authentication.

![New loan application modal snapshot](public/screenshots/new-loan-application.png)

Open locally: `/loans`

### 4. Document Intake

![Document Intake at 1440×1080](public/screenshots/document-intake-1440x1080.png)

**Purpose:** A general-purpose document reader for reviewing structured information from documents. It is not tied to a lending or other industry workflow.

**Features**

- Upload or drag in up to 10 PDF, PNG, JPG, or DOCX files for a batch analysis.
- Extract PDF/DOCX text locally and use Tesseract.js OCR for image-only PDFs and photos.
- Detect or manually select invoice, receipt, contract, form, ID, payslip, or other.
- Review extracted fields and tables with source text, page citations when available, and confidence when scored.
- Review results in Summary, Fields, Tables, and Full text tabs; edit and confirm field values while retaining originals.
- Ask questions using exact matching document text; answers include a page citation when the format provides page locations and say when information is not found.
- Save reusable field templates, export reviewed results as server-generated PDF, JSON, or CSV, and save versioned reports.
- Browse fictional invoice, receipt, contract, and scanned-form samples.
- Track monthly processed-page units; delete analyses and saved reports.

**Planned:** Persistent source-file viewing after a browser session ends, language selection, and verified multi-tenant authentication/isolation.

**How to use:** Open `/document-intake`, upload or choose a sample, select a document type or keep Auto-detect, optionally choose a template or list fields to find, then select **Analyze**. Review and confirm the values and source evidence, export a format or save a versioned report, and find saved reports in the document list.

**Supported files and limits:** PDF, PNG, JPG/JPEG, and DOCX; 5 MB per file, up to 10 files per batch, up to 50 pages per PDF, 20 megapixels per image, and 50 MB expanded DOCX archive size. Extracted text is limited to 500,000 characters per document. DOCX layout does not provide reliable physical page numbers.

**Setup:** Extraction uses the local `pdfjs-dist`, `mammoth`, `tesseract.js`, and `@napi-rs/canvas` packages. MongoDB is used for reviewed analyses, templates, usage counts, and saved reports. Configure `MONGO_URI` or `MONGODB_URI` as needed and `DOCUMENT_INTAKE_RETENTION_DAYS` to set retention (1–3650 days; default 30). On first OCR use, Tesseract.js may fetch English trained data from its configured model location; uploaded document bytes are processed locally and are not sent to that host.

**Data handling:** This build uses one fixed demo tenant and does not provide customer-level tenant isolation or authenticated access; do not use it for confidential or production SaaS data. Upload bytes stay in memory during analysis. Extracted text, fields, and saved reports are stored in MongoDB and expire after the configured retention period; users can delete analyses and reports earlier. MongoDB TTL cleanup is asynchronous. Existing legacy loan-intake records are not migrated or purged automatically and are not exposed by this route. Monthly usage counts are stored for the demo tenant; DOCX contributes one processing unit because physical page count is unavailable. Never place real personal or sensitive documents in the demo.

Sample files are in `public/document-intake-test-data/`: `invoice.pdf`, `receipt.jpg`, `contract.pdf`, and `scanned-form.pdf`.

### 5. Ledger Bridge Migration Demo

![Ledger Bridge at 1440×1080](public/screenshots/migration-tool-1440x1080.png)

A front-end-only demo of migrating sample accounting data from LegacyBooks to CloudLedger.

- Maps source fields to target fields and validates sample records.
- Simulates migration in dependency order: accounts, customers, then invoices.
- Choose one of three detailed `.xlsx` reports or upload a workbook to migrate its records.
- Calculates invoice totals from quantity, unit price, discounts, taxes, fees, and credits using integer centavos; summarizes amounts by record type and category.
- Shows simulated reconciliation and allows downloading a detailed CSV report.
- Uses fictional sample data only; no real accounts are connected and no migration backend is configured.

Workbooks must contain a `Migration Data` sheet with columns `Record Type`, `Source ID`, `Name`, `Reference`, `Category`, `Subcategory`, `Department`, `Currency`, `Date`, `Quantity`, `Unit Price (centavos)`, `Discount (centavos)`, `Tax (centavos)`, `Fees (centavos)`, `Credits (centavos)`, and `Reported Amount (centavos)`. Record types are Accounts, Customers, and Invoices; currency must be PHP and amounts are integer centavos. Uploads are limited to 5 MB and 500 records.

Sample files: `public/migration-samples/monthly-sales-report.xlsx`, `project-expense-report.xlsx`, and `quarterly-ledger-report.xlsx`.

Open locally: `/migration-tool`

### 6. Housing Admin Dashboard

![Housing Admin Dashboard at 1440×1080](public/screenshots/housing-admin-1440x1080.png)

A two-sided snow removal and landscaping marketplace demo. Visitors can browse every approved
provider listing, filter by category or service area, and request service without signing in or
subscribing. Admins can sign in to manage users, moderate listings and homeowner requests, review
provider subscriptions, invite providers with custom access, and inspect audit activity.
By default, the marketplace and admin dashboard use fictional in-memory records and simulated
admin sign-in. Optional MongoDB API mode persists requests and administration changes in the
existing portfolio MongoDB database, verifies admin roles and account status on every request,
and uses revocable server-side sessions plus hashed, single-use invitation tokens. Housing adds
its own collections; it does not require another MongoDB deployment. No invitation email delivery
is configured; invitation links must be shared securely. Use fictional/test data only.

Concept demo · fictional data; not affiliated with any real company.

Open locally: `/housing-admin`

#### Enable Housing MongoDB mode

Housing reuses the MongoDB deployment and database already used by the Express API. The existing
Render service uses its configured `MONGO_URI`; keep that setting and do not provision a second
MongoDB service or database. Housing stores data in its own collections alongside the other
portfolio features.

1. For local development, copy `server/.env.example` to `server/.env` and set `MONGO_URI` to the
   same URI used by the existing app. Set `HOUSING_ADMIN_EMAIL` and `HOUSING_ADMIN_PASSWORD`
   (12–128 characters); optionally set `HOUSING_ADMIN_NAME`. For Render, set the admin variables
   in the existing service environment and leave its configured `MONGO_URI` unchanged. The seed
   command creates the first active admin only when that email does not already exist.
2. Run `npm --prefix server run seed:housing` once with the existing database URI and admin
   variables available to the command. It idempotently adds the admin and fictional provider/listing
   samples; it does not replace the app's other collections. Keep `.env` private and never commit it.
3. Copy `.env.example` to the frontend `.env` and set `VITE_HOUSING_API=true`. Set
   `VITE_HOUSING_API_BASE_URL` only when the API is hosted on a different origin.
4. Start the app with `npm run dev`. The server and seed command must use the same URI. In local
   development, if neither `MONGO_URI` nor `MONGODB_URI` is configured, the server uses MongoDB
   Memory Server and API data resets when the server restarts.

The page uses its mock service unless `VITE_HOUSING_API=true`. In API mode, admins use the
MongoDB-backed account provisioned by the trusted seed command. Admin passwords are stored as
scrypt hashes. Sign-in creates an eight-hour random session token; MongoDB stores only its hash,
and sign-out revokes the session. Admin role and active account status are checked on every
protected request. Providers set a password while accepting a copied, single-use invite link;
waived access is applied when the account is created. No email is sent. Configure and serve the
Express API for API mode; the existing Azure Static Web Apps configuration returns 503 for
`/api/*`.

Public service requests collect a visitor's name, email, service address or area, and request
details. In API mode, these details are stored with the job request and visible to admins; only
approved listings from active providers are public. This demo does not process payments or
subscribe homeowners.

### 7. Math Tutor

![Math Tutor at 1440×1080](public/screenshots/math-tutor-1440x1080.png)

A browser-only demo for practising Grade 8 linear equations. Students can work through steps with
MathLive, use lessons and hints, try adaptive practice, and complete teacher-assigned tasks. The
textbook and skill map include a check-in that recommends a subtopic whose prerequisites are met.
Teachers can create assignments and view Activity, Insights, Mastery, Tasks, and Skills reports
with CSV export. Reports also have a separate fictional sample-data view.

Open `/math-tutor`, select a demo student, and choose **Practice and tasks**, **Textbook**, or
**Skills**. Switch to **Teacher** to assign work or view reports. Correct and incorrect check-in
answers count once toward adaptive mastery; unreadable answers do not.

Newly completed adaptive and assigned questions earn 6 points without skipping, plus 4 for no
incorrect or skipped steps, and 10 for an assigned question completed by its due date. A student
can earn points only once per generated question identity. Check-ins and anonymous sample practice
do not earn points. Earlier completions are not scored retroactively because their completion times
were not recorded. Weekly points use the browser's local Monday-to-Sunday week.

In default demo mode, identities and data are fictional. Progress, assignments, check-ins, and points
remain in this browser; the role switch is not authentication and answers can be inspected. Resetting
the demo removes its saved data.

#### Optional Math Tutor API preview

The API preview supports teacher and student sign-in, generated assignments, server-checked steps,
hints, skips, and a basic class report. It is not yet a replacement for the demo: adaptive practice,
check-ins, lessons, Skills and the detailed reports are not available in API mode. Use fictional test
data only; this preview is not ready for production or real student information.

1. Configure the existing `MONGO_URI` (or `MONGODB_URI`) for the Express server and set
   `MATH_TUTOR_API_ENABLED=true`. No second MongoDB deployment or database is needed. The preview
   creates Math Tutor collections in the existing database and consumes its existing storage quota.
2. Set `MATH_TUTOR_TEACHER_NAME`, `MATH_TUTOR_TEACHER_USERNAME`, and
   `MATH_TUTOR_TEACHER_PASSWORD` (12–128 characters) in the server environment, then run
   `npm --prefix server run seed:math-tutor` once. The command refuses to overwrite an existing
   username. Keep credentials private and never commit them.
3. Set `VITE_MATH_TUTOR_API=true` in the frontend environment. Set
   `VITE_MATH_TUTOR_API_BASE_URL` only when the API is on another origin, and start the app. The
   teacher can create student accounts and must share their credentials securely; no email is sent.

API mode requires the configured persistent MongoDB connection and reports an error if it is
unavailable. It uses hashed passwords and expiring, revocable sessions; signing in again is required
after a page reload. Assignment dates are evaluated in UTC. The server checks class membership and
grades working lines; responses omit seeds and unrevealed solution steps. Skip explicitly reveals
the next step. Mathematical answers can still be derived from the questions themselves. The
existing browser-local demo remains the default and is not automatically uploaded.

The standalone backend contains generated CommonJS copies of the shared question generator and
checker. After changing those TypeScript sources, run `npm run sync:math-tutor-server` and include
the regenerated files. The checker test runs the same cases against both implementations.

### 8. Rico's Hotel

![Rico's Hotel at 1440×1080](public/screenshots/ricos-hotel-1440x1080.png)

Phase 1 adds the public, guest-facing shell for a fictional Filipino hotel. It includes
responsive navigation, seed-based room and page content, room detail views, Hotels structured
metadata, enquiries and event form placeholders, accessibility fallbacks and the Philippine
configuration for PHP, `en-PH`, Manila time and 12% VAT.

Open `/ricos-hotel`. The demo is browser-only and clearly labels that no real booking or payment
is available. No real guest, room, contact or payment data is processed.

The hotel now includes a seven-phase portfolio implementation: public pages, mock search and
pricing, browser booking lifecycle, role-switchable admin demo, Express/PostgreSQL API modes,
mock/PayMongo payment boundaries and handover documentation. Open `/ricos-hotel/admin` for the
demo administration portal. Real bookings and payments are not enabled by default.
The hotel, pool and room images are user-provided AI-generated concepts, not photographs of a real
property; dining and event visuals remain illustrations.

### 9. Omorson Industrial Corporation

![Omorson Industrial Corporation at 1440×1080](public/screenshots/omorson-1440x1080.png)

A fictional Philippine engineering, procurement and construction company website concept.
Explore the interactive project lifecycle, services, fictional projects and openings, safety
commitments, and a searchable sample materials catalogue. Material examples are adapted from a
2014–2015 list and are not current quotations or availability. Product images are illustrative;
unrecognized materials show an unavailable placeholder. This is a frontend-only demo;
the company and projects are fictional.

Open locally: `/omorson`

The Login button lets employees or admins enter a **browser-only demo**, not real authentication. Employees
sign in with a fictional number from 1–50 at `/omorson/login/employee`; choosing Admin enters
the admin demo without credentials. Do not enter real personal data. The time clock uses
12-hour Philippine time, while timestamps are stored in UTC.

The fictional roster and time entries are stored in this browser's `localStorage`; sessions
are kept per tab in `sessionStorage`. On first use, fictional weekday time records are added
for the past four weeks, excluding today; one or two sample arrivals are late. Existing entries
are preserved, and days overlapping an existing shift are not seeded. Records are labelled as
demo samples. Clearing site data removes them. Resetting demo data restores the 50 fictional
employees, sample history and ten sample projects, replacing recorded entries and project changes.
Sample projects use materials still present in the catalogue. This local-only example is not secure,
is not synchronized between devices, and does not provide concurrency guarantees across tabs.
Storage errors are displayed; invalid saved data is not automatically overwritten.
Admins can add, edit and delete catalogue materials in the existing four categories. These
changes are also stored in this browser and appear on the public catalogue; they are not a
live inventory and are not affected by the employee-data reset. A material assigned to a project
must be removed from all projects before it can be deleted.
The admin workspace has separate Employees, Time Records, Materials and Projects views with search
and five items per page. Select an employee to see their last 28 days in a calendar; older
or future records remain available under Other dates. Admins can manage project dates, material
quantities, multiple employee deployments and employee-specific off-site dates. Employees can
see their current projects and upcoming off-site dates. Project dates are inclusive and use
Philippine time. The employee calendar navigates month by month from the last four weeks through
six calendar months ahead, showing scheduled projects and off-site dates alongside recorded shifts.
Managed projects are separate from the public project concepts.

## Technology Stack

- Frontend: React 19, TypeScript, Vite, Material UI, Redux Toolkit
- Backend: Node.js, Express
- Database: MongoDB with local MongoDB or MongoDB Memory Server fallback
- Styling: CSS, Sass, feature-local SCSS
- Routing: React Router
- Testing: Housing Mongo API and invitation flows, loan workflow transitions, and Document Intake
  extraction and export checks

## Getting Started

### Install

```bash
npm install
cd server
npm install
cd ..
```

### Run locally

```bash
npm run dev
```

This starts:

- React/Vite frontend at `http://localhost:5173`
- Express API at `http://localhost:5000`

### Available scripts

```bash
npm run dev          # Run frontend and backend together
npm run dev:client   # Run Vite only
npm run dev:server   # Run Express only
npm run build        # Create the production build
npm run lint         # Run ESLint
node --test server/test/*.test.js
```

## Environment

The server supports:

- `MONGO_URI` or `MONGODB_URI` for the existing persistent MongoDB database (Render uses `MONGO_URI`)
- `FRONTEND_URL` for deployed frontend CORS configuration
- `PORT` for the Express server port
- `NODE_ENV` for environment behavior
- `HOUSING_ADMIN_EMAIL`, `HOUSING_ADMIN_PASSWORD`, and optional `HOUSING_ADMIN_NAME` for the
  one-time Housing bootstrap command

If neither MongoDB URI is configured, the server starts MongoDB Memory Server and seeds the existing demo data.

## API routes

- `/api/workers`
- `/api/products`
- `/api/orders`
- `/api/loans`
- `/api/loans/demo-users`
- `/api/health`
- `/api/intake/samples`
- `/api/intake/analyze`
- `/api/intake/cases/:id`
- `/api/housing/*` (Housing API; requires an active admin account in MongoDB)

## Deployment

The existing Render configuration builds the Vite frontend and serves it together with the Express API. Static Web Apps configuration preserves SPA routing for `/tables`, `/ecommerce`, `/loans`, `/document-intake`, `/migration-tool`, `/housing-admin`, `/math-tutor`, and `/ricos-hotel`.
