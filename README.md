# Rico Portfolio App

A full-stack portfolio built with React, TypeScript, Vite, Material UI, Node.js, Express, and MongoDB. It showcases three complete application demos and a professional developer profile.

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

![Loan Origination snapshot](public/screenshots/loans.png)

Open locally: `/loans`

## Technology Stack

- Frontend: React 19, TypeScript, Vite, Material UI, Redux Toolkit
- Backend: Node.js, Express
- Database: MongoDB with local MongoDB or MongoDB Memory Server fallback
- Styling: CSS, Sass, feature-local SCSS
- Routing: React Router
- Testing: Node test runner for loan workflow transitions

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
node --test server/test/loan-transition.test.js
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

## Deployment

The existing Render configuration builds the Vite frontend and serves it together with the Express API. Static Web Apps configuration preserves SPA routing for `/tables`, `/ecommerce`, and `/loans`.
