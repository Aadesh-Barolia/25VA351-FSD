# PeopleOS — Human Resource Management System

A MERN-style HRMS assignment implementation with separate frontend and backend applications.

## Modules included

- Role-based workspace: Admin, Manager and Employee
- Employee directory: create, update, search, filter, deactivate/delete
- Departments: create/update and assign department managers
- Attendance: check-in, check-out, working hours and monthly history
- Leave: Casual, Sick and Earned requests, balances, history and approvals
- Payroll: monthly salary calculation and printable salary slips
- Dashboard: workforce counts, department chart, attendance snapshot and notifications

## Project structure

```text
HRMS/
├── Backend/
│   ├── config/
│   ├── middleware/
│   ├── models/
│   ├── scripts/
│   ├── utils/
│   ├── package.json
│   ├── .env.example
│   └── server.js
├── Frontend/
│   ├── src/
│   ├── package.json
│   ├── index.html
│   └── vite.config.js
├── API_DOCUMENTATION.md
├── DATABASE_SCHEMA.md
└── README.md
```

## Requirements

- Node.js 18 or newer
- MongoDB Community Server or MongoDB Atlas
- Two terminals

## 1. Configure the backend

```bash
cd Backend
npm install
```

Copy `Backend/.env.example` to `Backend/.env` and set your MongoDB URI, session secret and initial admin credentials.

Example:

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/hrms
SESSION_SECRET=use-a-long-random-value-here
ADMIN_NAME=HR Administrator
ADMIN_EMAIL=admin@hrms.local
ADMIN_PASSWORD=ChangeMe123!
```

Create the initial administrator:

```bash
npm run seed
```

The seed command creates the account only if that email does not already exist.

Start the API:

```bash
npm run dev
```

The API runs at `http://localhost:5000`.

## 2. Start the frontend

Open a second terminal:

```bash
cd Frontend
npm install
npm run dev
```

Open the Vite URL shown in the terminal, normally `http://localhost:5173`.

The Vite development server proxies `/api` requests to the backend.

## 3. Production build

```bash
cd Frontend
npm run build
```

The generated static site is in `Frontend/dist`. For deployment, host the frontend and backend behind the same site origin or configure a trusted HTTPS session-cookie setup and proxy.

## Authentication note

As requested for this version, this project does not use JWT or bcrypt. It uses Express server-side sessions and Node.js built-in `crypto.scrypt` password hashing. The default Express session store is in-memory and is intended for a classroom/local demonstration. Use a persistent session store and HTTPS cookie configuration before production deployment.

## Default initial administrator

The credentials are the values you set in `Backend/.env` before running `npm run seed`. There is no hardcoded production password.

## Payroll calculation

For the assignment demo, monthly salary is split as:
- Basic: 80% of monthly gross salary
- Allowances: remaining 20%
- Deductions: 10% of basic salary
- Net pay: gross earnings minus deductions

This is a transparent sample formula for demonstration. Replace it with your institution/company's payroll policy if required.

## Leave policy

The demo annual allowance is:
- Casual: 12 days
- Sick: 10 days
- Earned: 15 days

Leave duration is counted in calendar days. Pending requests reserve balance; rejected requests restore it.

## Important limitations

- Express's default in-memory session store is not suitable for a horizontally scaled or production deployment.
- Payroll and leave rules are sample academic policies, not statutory payroll/tax calculations.
- Email delivery, document uploads, Excel export, PDF generation beyond browser print-to-PDF, and real-time Socket.IO notifications are bonus items and are not included.
- Back up your MongoDB data before testing destructive operations.
