# Rico Portfolio App

A full-stack portfolio built with React, TypeScript, Vite, Material UI, Node.js, Express, and MongoDB. It showcases five application demos and a professional developer profile.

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

![New loan application modal snapshot](src/components/loans/new-loan-application.png)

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

The existing Render configuration builds the Vite frontend and serves it together with the Express API. Static Web Apps configuration preserves SPA routing for `/tables`, `/ecommerce`, `/loans`, `/document-intake`, and `/migration-tool`.
