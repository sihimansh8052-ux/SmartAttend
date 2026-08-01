# SmartAttend – Automated Student Attendance Monitoring and Analytics System

SmartAttend is a secure, full-stack, real-time college student attendance portal. It replaces traditional paper registers with a secure browser-based dynamic QR code scanning and checking mechanism, integrated with instant dashboard reports, analytics charts, and low-attendance indicators.

---

## 🌟 Key Features

1. **Role-Based Authentication:** Distinct portal boards for Admins, Teachers, and Students.
2. **Secure Dynamic QR Attendance:** Server-signed tokens with automated expiry countdowns. No static student ID QR code hacks.
3. **Anti-Fraud Security:** Compound MongoDB indices prevent double-logging. Check-ins are validated against academic class enrollments.
4. **Real-time Live Synced Dashboards:** Socket.IO pushes check-in notifications to the teacher's screen in real-time as students scan.
5. **Interactive Recharts Analytics:** Visualizes daily present trends, subject metrics, and department averages.
6. **Student Attendance Calendars:** Interactive month-by-month calendar visualizer showing present (green) vs absent (red) status.
7. **CSV & PDF Report Exporting:** Custom CSS print styles format professional PDF reports on print. Tabular logs export instantly to local CSV.
8. **VM Scanning Fallback:** QR Scanner includes a text field to manually paste active tokens, facilitating evaluation in VMs.

---

## 🛠️ Technology Stack

* **Frontend:** React.js, Vite, Tailwind CSS, React Router, Recharts, Axios, Lucide Icons, and HTML5-QRCode scanner.
* **Backend:** Node.js, Express.js, Socket.IO, JWT Auth, bcryptjs, and Multer.
* **Database:** MongoDB (Mongoose schemas) with `mongodb-memory-server` automated fallback.

---

## 📂 Folder Structure

```text
smart-attend/
│
├── frontend/
│   ├── src/
│   │   ├── components/      # Reusable ProtectedRoute and wrapper modals
│   │   ├── pages/           # Switcher, Admin, Teacher, Student, CRUD, Reports, and Calendar pages
│   │   ├── layouts/         # Collapsible sidebar frame
│   │   ├── context/         # AuthContext keeping Axios header bindings
│   │   ├── index.css        # Tailwind directives and print CSS
│   │   ├── main.jsx         # React root bind
│   │   └── App.jsx          # Route tree definitions
│   ├── package.json
│   └── .env.example
│
├── backend/
│   ├── controllers/         # Auth, Students, Teachers, Subjects, Sessions, Reports, Analytics
│   ├── routes/              # Express endpoint routers
│   ├── models/              # User, Student, Teacher, Subject, Session, Attendance schemas
│   ├── middleware/          # JWT protect and authorize gatekeepers
│   ├── utils/               # Database connection and seeder helpers
│   ├── tests/               # assert unit test suite
│   ├── server.js            # Express server entry point
│   ├── package.json
│   └── .env.example
│
└── README.md                # Documentation guide
```

---

## ⚙️ Environment Variables

### Backend (`backend/.env`)

```text
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/smartattend
JWT_SECRET=smartattend_super_secret_jwt_token_key_12345
CLIENT_URL=http://localhost:5173
USE_MEMORY_DB=true
```

### Frontend (`frontend/.env`)

```text
VITE_API_URL=http://localhost:5000/api
VITE_SOCKET_URL=http://localhost:5000
```

---

## 🚀 Setup & Installation

### Prerequisites

- **Node.js (v22+)** and **npm** must be installed on your machine.
- *Note:* MongoDB is **not** strictly required! If you do not have MongoDB running locally, the server connects automatically to an in-memory replica (`mongodb-memory-server`), and seeds it with demo accounts.

### Step 1: Install Dependencies

Open a terminal at the project workspace directory:

```bash
# Install backend packages
cd backend
npm install

# Install frontend packages
cd ../frontend
npm install
```

### Step 2: Running the Verification Tests

Before running the server, verify the core auth and duplicate-prevention index functions using our test suite:

```bash
cd ../backend
npm test
```

### Step 3: Run the Development Servers

Start the backend API and frontend React dev servers:

**Backend Server (in terminal 1):**

```bash
cd backend
npm start
```

**Frontend Dev Server (in terminal 2):**

```bash
cd frontend
npm run dev
```

*Frontend will run at: [http://localhost:5173](http://localhost:5173)*

---

## 🔑 Seeded Demo Credentials

On server startup, the database is scanned. If empty, the system writes these credentials automatically:

| Role | Name | Email | Password | Details |
| :--- | :--- | :--- | :--- | :--- |
| **Admin** | Administrator | `admin@smartattend.com` | `admin123` | Full dashboard access |
| **Teacher** | Dr. Alan Turing | `alan@smartattend.com` | `teacher123` | CSE assigned subjects |
| **Teacher** | Prof. Grace Hopper | `grace@smartattend.com` | `teacher123` | CSE Database systems |
| **Student** | James Smith | `student01@smartattend.com` | `student123` | CSE class 95% attendance |
| **Student** | John Doe | `student02@smartattend.com` | `student123` | CSE class (68% - Warning) |
| **Student** | Robert Johnson | `student03@smartattend.com` | `student123` | CSE class (55% - Critical) |

---

## 📡 REST API Summary

* **Auth:**
  * `POST /api/auth/login` - Authenticates credentials, issues JWT token
  * `GET /api/auth/me` - Resolves details for current session user
* **Students:**
  * `GET /api/students` - Paginated & searchable list (Admin/Teacher only)
  * `POST /api/students` - Enrolls a student, creates User auth account
  * `PUT /api/students/:id` - Updates profile & auth sync
  * `DELETE /api/students/:id` - Deletes student profile & login user
* **Faculty & Subjects:**
  * `GET /api/teachers` - Lists all faculty records
  * `POST /api/teachers` - Registers new teacher details & logins
  * `GET /api/subjects` - Lists subject configurations
  * `GET /api/subjects/teacher/:teacherId` - Subjects assigned to an instructor
* **Attendance Sessions:**
  * `POST /api/attendance/session` - Opens a new QR session (Teacher only)
  * `POST /api/attendance/mark` - Submits scanned QR token (Student only)
  * `POST /api/attendance/manual` - Submits manual register check-in sheet
  * `GET /api/attendance/session/:id` - Dynamic details & status check
  * `GET /api/attendance/session/:sessionId/attendance` - Students checked in
  * `GET /api/attendance/student/:id/summary` - Percentage calculations
  * `GET /api/attendance/student/:id/calendar` - Chronological log calendar
* **Analytics & Reports:**
  * `GET /api/analytics/overview` - Metrics & top low-attendance warnings
  * `GET /api/analytics/charts` - Recharts dataset endpoints
  * `GET /api/reports/attendance` - Attendance logs matching search filters

---

## 🛠️ Troubleshooting & Support

1. **Virtual Machines / Camera Access:** If browser scanning fails because camera hardware is not forwarded, click "Scan Attendance QR" inside the student portal, scroll down, and copy-paste the raw token text displayed on the teacher's session panel into the token text box. Click Submit.
2. **MongoDB Memory Server Download takes time:** On first boot, the memory server downloads the MongoDB engine binary. Please wait up to a minute for the command to log `MongoDB In-Memory Connected`.
