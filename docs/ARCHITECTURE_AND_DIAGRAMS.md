# MediCare — Full-Stack Doctor Appointment Booking System
## Phase 1: Architecture, Database Design & UML Diagrams

> [!NOTE]
> **Database Portability Decision**: The system is built with a **real relational SQL schema** targeting **MySQL 8+** (`database/schema.sql` and `database/seed.sql`). To ensure zero-friction local execution and automated testing even on machines without a running MySQL daemon, the backend includes a clean database adapter supporting **both MySQL (`mysql2/promise`) and SQLite (`sql.js` / `better-sqlite3`)** with identical tables, foreign keys, constraints, and parameterized SQL queries. Set `DB_CLIENT=mysql` in `.env` for production MySQL or `DB_CLIENT=sqlite` for instant local execution.

---

## 1. System Architecture

```mermaid
flowchart TB
    subgraph Client["Frontend (React + TypeScript + Vite + Tailwind CSS)"]
        UI["Pages & Reusable UI Components"]
        Router["React Router v6 + Protected Routes"]
        AuthCtx["AuthContext (JWT + Role State)"]
        API["Axios/Fetch API Client"]
        UI --> Router --> AuthCtx --> API
    end

    subgraph Server["Backend (Node.js + Express.js REST API)"]
        MW["Security & Middleware (CORS, Helmet, Rate Limit, JWT Auth, RBAC, Zod Validation)"]
        Routes["REST API Routes (/api/auth, /api/doctors, /api/specialties, /api/appointments, /api/schedules, /api/reviews, /api/notifications, /api/admin)"]
        Services["Business Logic (Booking Engine, Availability Calculator, Mock Email Notifier)"]
        DBAdapter["Relational DB Adapter (MySQL / SQLite)"]
        API -- "HTTPS / JSON + Bearer JWT" --> MW --> Routes --> Services --> DBAdapter
    end

    subgraph Data["Persistent Storage"]
        DB[("MySQL 8+ / SQLite Relational Database")]
        EmailLog["Mock Email Dispatch Log (Notifications Table)"]
        DBAdapter --> DB
        Services --> EmailLog
    end
```

### Key Architectural Decisions
- **Layered Backend**: `routes → controllers → services → db` separation for testability, clarity, and maintainability.
- **Role-Based Access Control (RBAC)**: Middleware enforces `patient`, `doctor`, and `admin` permissions on every protected endpoint.
- **Double-Booking Prevention**: Enforced at **two** levels:
  1. **Application Transaction Level**: Verifies doctor schedule, rejects past timestamps, checks existing non-cancelled/non-rejected bookings inside a transaction.
  2. **Database Constraint Level**: Composite unique guard (`active_slot_key` / trigger or application-enforced unique index on active slots `(doctor_id, appointment_date, start_time)` where status is `Pending`/`Confirmed`/`Completed`).
- **Confidentiality**: Patients only see their own appointments; doctors only see appointments assigned to them with minimal required patient details; admins have audited platform-wide visibility.
- **Frontend State & UX**: Clean healthcare palette (**Primary Blue** `#0284c7` / `#0369a1`, **White** `#ffffff`, **Soft Emerald Green** `#10b981` / `#ecfdf5`), Lucide icons, Recharts analytics, toast notifications, loading skeletons, and full mobile responsiveness.

---

## 2. Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    USERS ||--o| PATIENTS : "has profile"
    USERS ||--o| DOCTORS : "has profile"
    USERS ||--o{ NOTIFICATIONS : "receives"
    SPECIALTIES ||--o{ DOCTORS : "categorizes"
    DOCTORS ||--o{ DOCTOR_SCHEDULES : "defines"
    DOCTORS ||--o{ APPOINTMENTS : "attends"
    PATIENTS ||--o{ APPOINTMENTS : "books"
    DOCTORS ||--o{ REVIEWS : "receives"
    PATIENTS ||--o{ REVIEWS : "writes"
    APPOINTMENTS ||--o| REVIEWS : "optionally reviewed by"

    USERS {
        int id PK
        varchar full_name
        varchar email UK
        varchar password_hash
        enum role "patient | doctor | admin"
        varchar phone
        varchar avatar_url
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }

    PATIENTS {
        int id PK
        int user_id FK "UK"
        date date_of_birth
        enum gender "male | female | other"
        text address
        varchar blood_group
        varchar emergency_contact
        text medical_notes
        timestamp created_at
    }

    SPECIALTIES {
        int id PK
        varchar name UK
        varchar slug UK
        text description
        varchar icon
        boolean is_featured
        timestamp created_at
    }

    DOCTORS {
        int id PK
        int user_id FK "UK"
        int specialty_id FK
        varchar license_number UK
        text bio
        int experience_years
        decimal consultation_fee
        varchar education
        varchar clinic_location
        varchar languages
        decimal rating_avg
        int review_count
        boolean is_featured
        timestamp created_at
    }

    DOCTOR_SCHEDULES {
        int id PK
        int doctor_id FK
        tinyint day_of_week "0=Sun..6=Sat"
        time start_time
        time end_time
        int slot_duration_minutes
        boolean is_available
    }

    APPOINTMENTS {
        int id PK
        int patient_id FK
        int doctor_id FK
        date appointment_date
        time start_time
        time end_time
        enum status "Pending | Confirmed | Completed | Cancelled | Rejected"
        text reason_for_visit
        text doctor_notes
        varchar cancellation_reason
        varchar booking_reference UK
        timestamp created_at
        timestamp updated_at
    }

    NOTIFICATIONS {
        int id PK
        int user_id FK
        varchar title
        text message
        enum type "booking | reminder | status | system"
        varchar channel "in_app | email_mock"
        boolean is_read
        timestamp created_at
    }

    REVIEWS {
        int id PK
        int doctor_id FK
        int patient_id FK
        int appointment_id FK "UK nullable"
        tinyint rating "1..5"
        text comment
        timestamp created_at
    }
```

### Table Relationships Explanation
1. **Users ↔ Patients (1:0..1)**: Every patient account stores authentication credentials in `users` and clinical/personal demographics in `patients` with a unique `user_id` foreign key (`ON DELETE CASCADE`).
2. **Users ↔ Doctors (1:0..1)**: Doctor accounts store login credentials in `users` and professional credentials/fees/ratings in `doctors`.
3. **Specialties ↔ Doctors (1:N)**: Each medical specialty groups multiple doctors; deleting a specialty is restricted (`ON DELETE RESTRICT`) while doctors remain assigned to it, preserving referential integrity.
4. **Doctors ↔ Doctor_Schedules (1:N)**: A doctor configures working hours per weekday (`0` = Sunday through `6` = Saturday) with configurable slot durations (e.g., 30 minutes).
5. **Patients & Doctors ↔ Appointments (1:N each)**: Each appointment links one `patient_id` and one `doctor_id` on a specific date/time with status tracking (`Pending`, `Confirmed`, `Completed`, `Cancelled`, `Rejected`).
6. **Users ↔ Notifications (1:N)**: System alerts, booking confirmations, status changes, and mock email confirmations are logged per user.
7. **Doctors, Patients & Appointments ↔ Reviews (1:N / 1:0..1)**: Patients can submit verified ratings (1–5) and comments for doctors, optionally tied to a unique `appointment_id` to prevent duplicate reviews per visit.
8. **Double-Booking Protection**: When booking or rescheduling, the backend runs a transactional check and database-level unique active slot enforcement ensuring no two active (`Pending`, `Confirmed`, `Completed`) appointments can occupy the same `(doctor_id, appointment_date, start_time)`.

---

## 3. UML Diagrams

### 3.1 Use Case Diagram

```mermaid
flowchart LR
    Patient(["Patient"])
    Doctor(["Doctor"])
    Admin(["Administrator"])

    subgraph System["MediCare Booking System"]
        UC1["Register / Login"]
        UC2["Browse Doctors & Specialties"]
        UC3["View Doctor Profile & Availability"]
        UC4["Book Appointment"]
        UC5["Reschedule / Cancel Appointment"]
        UC6["Leave Doctor Review"]
        UC7["Manage Working Schedule"]
        UC8["Accept / Reject / Complete Appointment"]
        UC9["Manage Users & Doctors"]
        UC10["Manage Medical Specialties"]
        UC11["Monitor All Appointments & Analytics"]
    end

    Patient --> UC1
    Patient --> UC2
    Patient --> UC3
    Patient --> UC4
    Patient --> UC5
    Patient --> UC6

    Doctor --> UC1
    Doctor --> UC7
    Doctor --> UC8

    Admin --> UC1
    Admin --> UC9
    Admin --> UC10
    Admin --> UC11
```

### 3.2 Class Diagram

```mermaid
classDiagram
    class User {
        +int id
        +string fullName
        +string email
        +string passwordHash
        +Role role
        +string phone
        +bool isActive
        +login()
        +updateProfile()
    }
    class Patient {
        +int id
        +int userId
        +date dateOfBirth
        +string gender
        +string bloodGroup
        +bookAppointment()
        +cancelAppointment()
        +rescheduleAppointment()
    }
    class Doctor {
        +int id
        +int userId
        +int specialtyId
        +string licenseNumber
        +int experienceYears
        +decimal consultationFee
        +float ratingAvg
        +setSchedule()
        +getAvailableSlots(date)
        +updateAppointmentStatus()
    }
    class Specialty {
        +int id
        +string name
        +string slug
        +string description
        +string icon
    }
    class DoctorSchedule {
        +int id
        +int doctorId
        +int dayOfWeek
        +time startTime
        +time endTime
        +int slotDurationMinutes
        +bool isAvailable
    }
    class Appointment {
        +int id
        +int patientId
        +int doctorId
        +date appointmentDate
        +time startTime
        +time endTime
        +AppointmentStatus status
        +string reasonForVisit
        +string bookingReference
        +validateSlot()
        +transitionStatus(newStatus)
    }
    class Review {
        +int id
        +int doctorId
        +int patientId
        +int appointmentId
        +int rating
        +string comment
    }
    class Notification {
        +int id
        +int userId
        +string title
        +string message
        +string type
        +bool isRead
    }

    User <|-- Patient
    User <|-- Doctor
    Specialty "1" --> "*" Doctor
    Doctor "1" --> "*" DoctorSchedule
    Patient "1" --> "*" Appointment
    Doctor "1" --> "*" Appointment
    Appointment "0..1" --> "0..1" Review
    Doctor "1" --> "*" Review
    User "1" --> "*" Notification
```

### 3.3 Activity Diagram — Booking an Appointment

```mermaid
flowchart TD
    Start([Start]) --> SelectSpec[Patient selects Medical Specialty]
    SelectSpec --> SelectDoc[Patient chooses a Doctor]
    SelectDoc --> FetchDates[System loads Doctor's available weekdays]
    FetchDates --> SelectDate[Patient picks an Appointment Date]
    SelectDate --> IsPast{Date in past?}
    IsPast -- Yes --> ErrDate[Show Error: Select future date] --> SelectDate
    IsPast -- No --> LoadSlots[System computes open slots minus booked slots]
    LoadSlots --> HasSlots{Slots available?}
    HasSlots -- No --> ErrNoSlot[Display No Available Slots] --> SelectDate
    HasSlots -- Yes --> SelectSlot[Patient selects Time Slot & enters Reason]
    SelectSlot --> Submit[Submit Booking Request]
    Submit --> AuthCheck{Authenticated as Patient?}
    AuthCheck -- No --> Login[Redirect to Login / Register] --> Submit
    AuthCheck -- Yes --> TxValidate[Backend validates slot & checks double booking]
    TxValidate --> Conflict{Slot already taken?}
    Conflict -- Yes --> ErrConflict[Return 409 Conflict & Refresh Slots] --> LoadSlots
    Conflict -- No --> Save[Insert Appointment with status = Pending]
    Save --> Notify[Create Notifications & Mock Email Confirmation]
    Notify --> Confirm[Show Booking Confirmation & Reference ID]
    Confirm --> End([End])
```

### 3.4 Sequence Diagram — Booking an Appointment

```mermaid
sequenceDiagram
    actor Patient
    participant Frontend as React Frontend
    participant API as Express REST API
    participant Service as Appointment Service
    participant DB as Relational DB (MySQL/SQLite)
    participant Mailer as Notification / Mock Email

    Patient->>Frontend: Select Specialty, Doctor, Date
    Frontend->>API: GET /api/doctors/:id/slots?date=YYYY-MM-DD
    API->>Service: getAvailableSlots(doctorId, date)
    Service->>DB: Query DOCTOR_SCHEDULES & active APPOINTMENTS
    DB-->>Service: Schedule + booked start_times
    Service-->>API: Open time slots list
    API-->>Frontend: 200 OK { slots }

    Patient->>Frontend: Choose Slot + Enter Reason + Confirm
    Frontend->>API: POST /api/appointments (Bearer JWT)
    API->>API: Verify JWT + Role(patient) + Zod validation
    API->>Service: createAppointment(payload)
    Service->>DB: BEGIN TRANSACTION
    Service->>DB: Check doctor exists & date/time in future
    Service->>DB: Check slot within doctor schedule
    Service->>DB: Check no active booking for (doctor_id, date, start_time)
    alt Slot Available
        Service->>DB: INSERT INTO appointments (status='Pending')
        Service->>DB: COMMIT
        Service->>Mailer: Log patient & doctor notifications + mock email
        Mailer-->>DB: INSERT INTO notifications
        Service-->>API: Created appointment + booking_reference
        API-->>Frontend: 201 Created
        Frontend-->>Patient: Display Confirmation Card
    else Slot Unavailable
        Service->>DB: ROLLBACK
        Service-->>API: ConflictError (409)
        API-->>Frontend: 409 Conflict
        Frontend-->>Patient: Alert user & refresh available slots
    end
```

---

## 4. Project Folder Structure

```text
doctor-appointment-system/
├── database/
│   ├── schema.sql                  # Full MySQL 8+ DDL (PK, FK, constraints, indexes)
│   └── seed.sql                    # Sample specialties, doctors, patients, schedules, appointments, reviews
├── backend/
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── server.js               # Express entry point & DB initialization
│       ├── app.js                  # Express app, middleware & route mounting
│       ├── config/
│       │   ├── env.js              # Environment variable loader
│       │   └── db.js               # Dual DB adapter (MySQL mysql2 + SQLite sql.js fallback)
│       ├── middleware/
│       │   ├── auth.js             # JWT verification & RBAC authorize()
│       │   ├── errorHandler.js     # Global structured error handler
│       │   └── validate.js         # Zod request body/query validator
│       ├── utils/
│       │   ├── slots.js            # Time slot generator & past-date validator
│       │   ├── mailer.js           # Mock email & in-app notification helper
│       │   ├── sanitize.js         # HTML stripping, phone and ID validation
│       │   └── seedSqlite.js       # Auto-seeds SQLite on first run if empty
│       ├── routes/
│       │   ├── auth.routes.js
│       │   ├── specialties.routes.js
│       │   ├── doctors.routes.js
│       │   ├── appointments.routes.js
│       │   ├── notifications.routes.js
│       │   ├── reviews.routes.js
│       │   ├── contact.routes.js
│       │   └── admin.routes.js     # (route files act as the controllers)
│       └── (tests in backend/tests/: unit.test.js, medicare.test.js)
├── frontend/
│   ├── .env.example
│   ├── package.json
│   ├── index.html
│   ├── vite.config.ts
│   ├── tsconfig.json
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   └── src/
│       ├── main.tsx
│       ├── index.css
│       ├── App.tsx                 # All 14 routes + protected route guards
│       ├── types/index.ts          # Shared TypeScript interfaces
│       ├── api/client.ts           # Typed API client with JWT injection
│       ├── context/AuthContext.tsx # Persistent auth state & role helpers
│       ├── components/
│       │   ├── Layout.tsx          # Sticky Navbar + Footer
│       │   ├── ProtectedRoute.tsx  # Auth & role route guard
│       │   ├── DoctorCard.tsx      # Reusable doctor card
│       │   ├── StatusBadge.tsx     # Appointment status pill
│       │   ├── LoadingSpinner.tsx  # Loading & skeleton states
│       │   └── SpecialtyIcon.tsx   # Icon for each specialty
│       ├── context/ToastContext.tsx # Success/error notifications
│       └── pages/
│           ├── HomePage.tsx
│           ├── AboutPage.tsx
│           ├── FindDoctorPage.tsx
│           ├── SpecialtiesPage.tsx
│           ├── DoctorProfilePage.tsx
│           ├── BookingPage.tsx
│           ├── LoginPage.tsx
│           ├── RegisterPage.tsx
│           ├── PatientDashboard.tsx
│           ├── DoctorDashboard.tsx
│           ├── AdminDashboard.tsx
│           ├── MyAppointmentsPage.tsx
│           ├── ContactPage.tsx
│           └── NotFoundPage.tsx
└── README.md                       # Complete installation, env, run & deployment guide
```
