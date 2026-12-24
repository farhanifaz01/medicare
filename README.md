# MediCare — Doctor Appointment Booking System

A full-stack web application for booking doctor appointments online. Patients find a doctor, see the free time slots and book; doctors manage their schedule and appointment requests; administrators manage users, doctors and medical specialties.

- **Frontend:** React 18 + TypeScript + Tailwind CSS (Vite)
- **Backend:** Node.js + Express REST API (JSON), JWT authentication, bcrypt
- **Database:** MySQL 8.0+ (`database/schema.sql`) or zero-setup SQLite (via `sql.js`)

Course: Software Project Training, Nanjing University of Information Science and Technology (NUIST)

GitHub repository: <https://github.com/farhanifaz01/medicare>

---

## Feature List

**All users**
- Register (patients), log in and log out with JWT tokens; passwords stored only as bcrypt hashes
- Role-based access control: Patient, Doctor and Administrator portals; protected routes on both frontend and backend
- Expired sessions are cleared automatically and the user is sent back to the login page

**Patients**
- Search doctors by name or specialty, with pagination
- View doctor profiles, ratings and reviews
- See real-time free time slots generated from each doctor's weekly schedule
- Book an appointment and receive a booking reference (e.g. `MED-4821-K7Q2Z`)
- Cancel or reschedule their own appointments
- Review a doctor after a **completed** appointment (one review per appointment)
- In-app notifications

**Doctors**
- Dashboard with today's appointments, upcoming visits and counts
- Confirm, reject or complete appointments and add visit notes
- Set weekly working hours and slot length (15–120 minutes)

**Administrators**
- Analytics dashboard: monthly appointments (bar chart), status distribution (pie chart), popular specialties
- Full create / read / update / delete for doctors and specialties
- Activate or deactivate any user account
- View all appointments and contact messages

**Booking rules and security**
- Past dates and slots starting within 15 minutes are rejected
- **No double booking:** checked in the API inside a database transaction *and* enforced by a unique index on active bookings
- A patient cannot hold two overlapping appointments
- Appointment status follows a fixed state machine (Pending → Confirmed → Completed; Pending → Rejected; Pending/Confirmed → Cancelled)
- Zod input validation, HTML stripping (XSS protection), Helmet security headers, CORS and origin check, login rate limiting (60 requests / 15 min)
- Correct HTTP status codes: 200/201, 400, 401, 403, 404, 409, 429, 500

---

## Prerequisites

| Software | Version |
| :--- | :--- |
| Node.js | 18 or newer (20 LTS recommended) |
| npm | 9 or newer (comes with Node.js) |
| A modern browser | Chrome, Edge, Firefox or Safari |
| MySQL (optional) | 8.0 or newer — only needed for MySQL mode |

---

## Setup Instructions (SQLite mode — no database installation needed)

### 1. Backend API
```bash
cd backend
cp .env.example .env      # Windows: copy .env.example .env
npm install
npm start
```
The API starts on **http://localhost:5000**. On first start it creates `backend/data/medicare.sqlite` and fills it with demo data (1 admin, 8 specialties, 6 doctors with schedules, 3 patients, sample appointments and reviews).

### 2. Frontend
Open a second terminal:
```bash
cd frontend
cp .env.example .env      # Windows: copy .env.example .env
npm install
npm run dev
```
Open **http://localhost:5173** in your browser.

### Using MySQL instead of SQLite
1. Create the database and demo data:
   ```bash
   mysql -u root -p < database/schema.sql
   mysql -u root -p < database/seed.sql
   ```
2. In `backend/.env` set:
   ```env
   DB_CLIENT=mysql
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=your_password
   DB_NAME=medicare_db
   ```
3. Restart the backend with `npm start`.

---

## Default Accounts

| Role | Email | Password |
| :--- | :--- | :--- |
| **Administrator** | `admin@medicare.com` | `Admin123!` |
| Doctor | `sarah.johnson@medicare.com` | `Doctor123!` |
| Patient | `john.doe@example.com` | `Patient123!` |

Change these passwords before any real deployment.

---

## Running the Tests

```bash
cd backend
npm install
npm test
```

- `tests/unit.test.js` — 10 unit tests for the time-slot, status-transition and input-sanitising helpers (no database needed)
- `tests/medicare.test.js` — 8 automated tests: 2 unit tests plus 6 integration tests that start the API on a temporary SQLite database and test booking, double booking, status transitions, admin CRUD, reviews and security

Test results and the bug log are in `docs/D3_Test_Report.docx`.

---

## Project Structure

```text
doctor-appointment-system/
├── README.md
├── database/
│   ├── schema.sql          # MySQL 8.0+ schema: 9 tables, PK/FK, CHECK, unique and index definitions
│   └── seed.sql            # MySQL demo data
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── src/
│   │   ├── app.js          # Express app, middleware, route registration
│   │   ├── server.js       # Starts the database and the HTTP server
│   │   ├── config/         # env.js (settings), db.js (MySQL + SQLite adapter, transactions)
│   │   ├── middleware/     # auth.js (JWT + roles), validate.js (Zod), rateLimit.js, errorHandler.js
│   │   ├── routes/         # auth, specialties, doctors, appointments, notifications, reviews, contact, admin
│   │   └── utils/          # slots.js, sanitize.js, mailer.js, seedSqlite.js
│   └── tests/              # unit.test.js, medicare.test.js
├── frontend/
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── api/client.ts   # fetch wrapper: base URL, JWT header, error handling, 401 redirect
│       ├── components/     # Layout, ProtectedRoute, DoctorCard, StatusBadge, LoadingSpinner, SpecialtyIcon
│       ├── context/        # AuthContext, ToastContext
│       ├── pages/          # 14 pages
│       └── App.tsx         # Routes
└── docs/                   # D-1 SRS, D-2 Design report, D-3 Test report, D-4 Slides
```

---

## REST API Overview

36 endpoints under `http://localhost:5000/api`. The full table (path, method, parameters, response) is in `docs/D2_Design_Report.docx`.

| Module | Base path | Endpoints |
| :--- | :--- | :---: |
| Authentication | `/api/auth` | 4 |
| Specialties | `/api/specialties` | 5 |
| Doctors | `/api/doctors` | 7 |
| Appointments | `/api/appointments` | 5 |
| Reviews | `/api/reviews` | 2 |
| Notifications | `/api/notifications` | 3 |
| Contact | `/api/contact` | 2 |
| Admin | `/api/admin` | 8 |

---

## Screenshots

![Home page](docs/screenshots/home.png)
![Find a doctor](docs/screenshots/find.png)
![Booking](docs/screenshots/book.png)
![Booking confirmed](docs/screenshots/confirm.png)
![Patient dashboard](docs/screenshots/patient.png)
![Doctor dashboard](docs/screenshots/doctor.png)
![Admin dashboard](docs/screenshots/admin.png)

## Documents

All course deliverables are in the [docs](docs) folder. See [docs/DOCUMENTS.md](docs/DOCUMENTS.md) for the full list and [docs/DEMO_GUIDE.md](docs/DEMO_GUIDE.md) for the live demo steps.

## Team

| Member | Student ID | Main contribution |
| :--- | :--- | :--- |
| Ifaz Farhan Alam | 202353080073 |SRS, design report, GitHub repository, test plan |
| Ruzibiza Shema Alain | 202353080118 | `Test report, Regression testing, Slides, presenter` |
| Aouinate Zineb | 202353080087 | `Group leader, source code(development), unit and API tests` |
| Harnane Chaimae | 202353080032 | `Source code(development), functional tests, bug log` |

---

## Use of AI Tools and Open-Source Software

**AI tools.** AI assistants were used for help, as allowed by the course rules: suggesting code, reviewing the code for bugs, and drafting documentation, diagrams and test cases. All generated material was checked, edited and tested by the team, and every member can explain the code.

**Open-source libraries.** The project uses the following open-source packages through npm. No other external source code was copied into the project.

| Package | Purpose | License |
| :--- | :--- | :--- |
| React, React DOM | User interface | MIT |
| React Router | Page routing | MIT |
| Recharts | Admin charts | MIT |
| lucide-react | Icons | ISC |
| Tailwind CSS, PostCSS, Autoprefixer | Styling | MIT |
| Vite, TypeScript | Build tools | MIT / Apache-2.0 |
| Express | REST API framework | MIT |
| jsonwebtoken | JWT tokens | MIT |
| bcryptjs | Password hashing | MIT |
| Zod | Input validation | MIT |
| Helmet, cors | HTTP security headers, CORS | MIT |
| dotenv | Environment settings | BSD-2-Clause |
| mysql2 | MySQL driver | MIT |
| sql.js | SQLite in JavaScript | MIT |
