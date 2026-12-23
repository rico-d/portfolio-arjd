# Rico Portfolio App

A full-stack portfolio built with React, TypeScript, Vite, Material UI, Node.js, Express, and MongoDB. It showcases four complete application demos and a professional developer profile.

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

![Loan Origination snapshot](public/screenshots/loans.png)

Open locally: `/loans`

### 4. AI Loan Review — Document Intake

A human-supervised document intake demo for reviewing fictional loan application documents.

- Fictional application form for income, debt, requested amount, and term
- Modal document library for selecting a test PDF
- PDF preview action for reviewing document contents before analysis
- In-memory multipart upload processing
- PDF, PNG, and JPEG file-type signature validation
- Mock document extraction with clean, income-mismatch, and name-mismatch samples
- Deterministic Phase 1 findings for name/employer mismatch, income variance, pay-period age,
  net-vs-gross pay, field confidence, and debt-to-income
- Summary status (`Clear`, `Needs review`, or `Blocked`) with finding count and overall confidence
- Declared-versus-extracted table, readable field labels, formatted money/dates, and collapsible evidence
- Server-enforced Loan Officer/Admin permission for Analyze and correction actions
- Server-generated PDF reports from saved Phase 1 analyses
- Versioned report storage with document-list filtering, View, and Download
- Role-aware Phase 3 workflow with Applicant, Loan Officer, Underwriter, Approver, and Admin
- Server-enforced workflow transitions, ownership, maker-checker, and append-only audit timeline
- Applicant draft/upload/request-info/resubmit flow
- Underwriter finding resolution/override and recommendation controls
- Approver e-signature confirmation with approve/reject/send-back controls
- Admin rule-threshold, sample-document, and audit-log controls
- Phase 4 drag-and-drop document packages with 1–3 PDF files
- Cross-document name, employer, and income consistency checks
- SHA-256 duplicate document detection
- Clickable extracted fields with a side-by-side PDF source viewer
- Extracted fields, source evidence, confidence levels, and audit trail
- MongoDB draft and confirmed intake cases with a 24-hour TTL
- Responsive Material UI interface for desktop and mobile

#### Demo role capabilities

Document Intake uses the same selectable demo identities as Loans; the capabilities below apply to this demo.

- **Applicant (Avery Applicant)** — Saves a draft, uploads documents, submits their own case, and replies to information requests before resubmitting. Internal findings and reports are not available to Applicants.
- **Loan Officer (Morgan Officer)** — Opens workflow cases, analyzes documents, checks the document checklist, requests information, verifies documents, and forwards cases to underwriting. Can export and save reports.
- **Underwriter (Uma Underwriter)** — Reviews findings and reports, resolves or overrides findings with a reason, and recommends approval, decline, or approval with conditions.
- **Approvers (Casey Approver and Jordan Approver)** — Review reports and recommendations, approve or reject with e-signature confirmation, or send a case back to underwriting. Maker-checker rules prevent deciding a case they created, processed, or underwrote.
- **Admin (Robin Admin)** — Analyzes documents, exports and saves reports, updates rule thresholds and sample-document details, and views the audit log.

![Document Intake analysis result](public/screenshots/document-intake-selected.png)

Open locally: `/document-intake`

Test PDF files are stored in `public/document-intake-test-data/`:

- `clean.pdf`
- `income-mismatch.pdf`
- `name-mismatch.pdf`

Select any test PDF from the Document Intake modal. The selected file is sent to the server as an in-memory multipart upload; it is not stored on disk or in MongoDB.

### Document Intake Phase 1 manual test

1. Open `/document-intake`.
2. Confirm the Analyze button explains why it is disabled until a document is selected.
3. Select `clean.pdf`, then Analyze. The summary should be Clear, with no findings.
4. Select `income-mismatch.pdf`, then Analyze. The summary should require review and show an income mismatch.
5. Select `name-mismatch.pdf`, then Analyze. The summary should require review and show a name mismatch.
6. Expand an extracted field to confirm source evidence is collapsed by default.
7. Clear a required application field to confirm inline validation and the disabled Analyze reason.

### Document Intake Phase 2 manual test

1. Open `/document-intake`.
2. Select `clean.pdf`, then Analyze.
3. Choose **Export PDF** and confirm the downloaded report contains application details,
   status, comparison table, findings, extracted fields/confidence, source file, generated
   by/at, rule version, and the sample-data disclaimer.
4. Choose **Save to document list**. Confirm the report appears with type, date, creator,
   View, and Download actions.
5. Save the report again and confirm a new version is created without overwriting the first.
6. Filter the document list to Report.
7. Repeat with `income-mismatch.pdf` and `name-mismatch.pdf`; confirm their report content
   reflects the saved analysis findings.

### Document Intake Phase 3 manual test

1. Open `/document-intake` and select the Applicant demo role.
2. Enter the application details, choose `clean.pdf`, and save a draft.
3. Upload the document, submit the application, and confirm the status changes to Submitted.
4. Select the Loan Officer demo role, open the case, and verify documents.
5. Forward the case to Underwriting.
6. Select the Underwriter demo role, resolve or override a finding with a reason, and recommend approval.
7. Select the Approver demo role, confirm the e-signature, and approve the case.
8. Confirm the workflow status becomes Approved and the audit timeline records each action.
9. Repeat the request-info flow with `income-mismatch.pdf`: Loan Officer requests an item,
   Applicant replies and resubmits, then continue the workflow.
10. Select the Admin role and update a rule threshold or sample-document label.
11. Confirm the Admin audit log contains the settings change.

### Document Intake Phase 4 manual test

1. Open `/document-intake` and select the Applicant demo role.
2. Save a draft, then drag and drop `clean.pdf`, `name-mismatch.pdf`, and
   `income-mismatch.pdf` into the package drop zone.
3. Assign payslip, identity, and bank statement types, then upload the package.
4. Select the Loan Officer demo role and open the case.
5. Confirm package cross-document findings show name and income inconsistencies.
6. Click an extracted field and confirm the side-by-side PDF viewer searches for the
   field evidence in the source file.
7. Try uploading the same package again and confirm duplicate detection rejects it.
8. Repeat with a package containing only `clean.pdf` and confirm no package mismatch
   findings are added.

## Technology Stack

- Frontend: React 19, TypeScript, Vite, Material UI, Redux Toolkit
- Backend: Node.js, Express
- Database: MongoDB with local MongoDB or MongoDB Memory Server fallback
- Styling: CSS, Sass, feature-local SCSS
- Routing: React Router
- Testing: Node test runner for loan workflow transitions and Document Intake mock extraction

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

- `MONGO_URI` or `MONGODB_URI` for a persistent MongoDB database
- `FRONTEND_URL` for deployed frontend CORS configuration
- `PORT` for the Express server port
- `NODE_ENV` for environment behavior

If MongoDB is unavailable, the existing server starts MongoDB Memory Server and seeds the existing demo data.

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

## Deployment

The existing Render configuration builds the Vite frontend and serves it together with the Express API. Static Web Apps configuration preserves SPA routing for `/tables`, `/ecommerce`, `/loans`, and `/document-intake`.
