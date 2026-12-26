# CarePulse Hospital Management System (HMS)

A full-stack, modular Hospital Management System built with **React (Vite) + Tailwind CSS**, **Node.js + Express.js**, and **MySQL (`mysql2/promise`)**, following a clean 4-layer, feature-based architecture with JWT authentication, 7-role RBAC, and automatic audit logging.

---

## Architecture & Folder Structure

```text
Hospital-System/
├── client/                         # React + Vite + Tailwind CSS frontend
│   ├── vercel.json                 # SPA routing rewrite for Vercel
│   └── src/
│       ├── App.jsx                 # Clean route definitions + ProtectedRoute
│       ├── components/             # Shared Sidebar, Navbar, AppLayout, Modal, StatusBadge
│       ├── context/AuthContext.jsx # Session state & auto-logout handling
│       ├── services/api.js         # Axios instance with JWT & 401 interceptors
│       ├── utils/roles.js          # Centralized 7-role definitions & nav permissions
│       └── modules/                # Feature-based module folders
│           ├── auth/               # LoginPage.jsx
│           ├── dashboard/          # DashboardPage.jsx
│           ├── patients/           # PatientList.jsx, AddPatientModal.jsx, PatientHistory.jsx
│           ├── doctors/            # DoctorList.jsx, DoctorSchedule.jsx
│           ├── appointments/       # AppointmentCalendar.jsx, BookAppointmentModal.jsx
│           ├── emr/                # EmrRecordPage.jsx
│           ├── laboratory/         # LabTestList.jsx, LabReportPrint.jsx
│           ├── pharmacy/           # PharmacyInventory.jsx, ProcessPrescription.jsx
│           ├── billing/            # BillingPage.jsx, PrintReceiptModal.jsx
│           ├── staff/              # StaffManagement.jsx, AttendanceLeaves.jsx
│           └── reports/            # ReportsAnalytics.jsx
└── server/                         # Node.js + Express.js backend
    ├── server.js                   # Express app, CORS, /uploads static, route mounts
    ├── config/db.js                # MySQL connection pool
    ├── database/
    │   ├── schema.sql              # Complete 16-table MySQL schema (hms_db)
    │   └── seed.sql                # Sample departments, doctors, medicines & 7 role accounts
    ├── middleware/                 # authMiddleware.js (JWT + RBAC), auditLogger.js, uploadMiddleware.js
    ├── controllers/                # 10 separate module controllers
    ├── routes/                     # 10 separate module route files
    └── utils/                      # asyncHandler.js, dbHelpers.js
```

---

## Prerequisites

- **Node.js** v18+ (tested with v24.20.0)
- **MySQL** 8.0+

---

## 1. MySQL Database Setup

1. Ensure your local MySQL server is running.
2. Import the schema and seed data:

```powershell
mysql -u root -p < server/database/schema.sql
mysql -u root -p < server/database/seed.sql
```

### Default Seeded Login Credentials

All seeded accounts share the password **`Hms@2026!`**:

| Role | Username | Email |
| :--- | :--- | :--- |
| Administrator | `admin` | `admin@hms.local` |
| Doctor | `dr_carter` | `carter@hms.local` |
| Nurse | `nurse_claire` | `claire@hms.local` |
| Receptionist | `reception_maya` | `maya@hms.local` |
| Laboratory Staff | `lab_liam` | `liam@hms.local` |
| Pharmacist | `pharm_noah` | `noah@hms.local` |
| Accountant | `acct_olivia` | `olivia@hms.local` |

*(Additional seeded doctors: `dr_patel`, `dr_silva`.)*

---

## 2. Running Locally

### Backend (`/server`)

```powershell
cd server
copy .env.example .env
# Edit .env with your DB_USER, DB_PASSWORD, DB_NAME=hms_db, and a strong JWT_SECRET
npm install
npm run dev
```

The API server runs at `http://localhost:5000` (health check: `GET /api/health`).

### Frontend (`/client`)

```powershell
cd client
npm install
npm run dev
```

The React app runs at `http://localhost:5173`. Vite automatically proxies `/api/*` and `/uploads/*` requests to `http://localhost:5000`.

---

## 3. Deploying to Render (Backend) & Vercel (Frontend)

### Backend on Render (Web Service)
1. Provision a managed MySQL database (e.g., Aiven, Railway, PlanetScale/MySQL, or AWS RDS) and import `server/database/schema.sql` and `server/database/seed.sql`.
2. Create a new **Web Service** on Render pointing to the `/server` root directory:
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
3. Configure Environment Variables on Render:
   - `PORT=5000`
   - `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME=hms_db`
   - `JWT_SECRET=<strong-random-secret>`
   - `JWT_EXPIRES_IN=8h`
   - `CLIENT_URL=https://your-hms-app.vercel.app`

### Frontend on Vercel
1. Import the repository into Vercel and set the **Root Directory** to `client`.
2. Framework Preset: **Vite** (`npm run build`, output directory `dist`).
3. Add Environment Variable:
   - `VITE_API_URL=https://your-hms-api.onrender.com/api`
4. `client/vercel.json` handles SPA client-side routing rewrites automatically.
