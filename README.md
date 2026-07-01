# Pharmaceutical Bin Lifecycle Management System (PBLMS)

**Version:** 1.0  
**Status:** In Development  
**Architecture:** Enterprise 4-Layer (React → Node.js → MySQL Stored Procedures → MySQL 8)

---

## Overview

The Pharmaceutical Bin Lifecycle Management System (PBLMS) is a workflow-driven lifecycle management application for reusable pharmaceutical bins used in manufacturing and warehouse environments. The system governs the complete lifecycle of every physical bin through a strict, role-enforced state machine — from loading with pharmaceutical material through unloading, cleaning, and quality assurance, back to loading.

Every operation is initiated by scanning a QR code attached to the bin, ensuring no manual lookup, no workflow bypass, and full audit traceability from creation to retirement.

### Key Features

- **QR Code-Driven Operations** — Every operational workflow begins with a QR code scan; no manual bin lookup
- **13-State Lifecycle Machine** — All transitions validated against a data-driven `Transition_Master` table
- **Five Role-Segregated Portals** — Administrator, Loader, Unloader, Cleaner, QA Inspector
- **Dual-Layer RBAC** — Enforced at both Node.js middleware and MySQL stored procedure levels
- **Immutable Audit Trail** — `bin_history` and `Audit_Log` have no UPDATE/DELETE privileges at the DB level
- **Concurrent Operation Locking** — Database-level mutual exclusion via `Lock_Table` + optimistic locking via `Row_Version`
- **Consecutive QA Failure Handling** — Automatic `Requires_Admin_Review` flagging at 3+ consecutive failures
- **Cycle Time Tracking** — Automatic calculation of end-to-end lifecycle duration per bin cycle
- **Enterprise Reporting** — 8 report types with XLSX/PDF export, date-range filtering, and pagination

---

## Technology Stack

| Layer | Technology | Version |
|-------|-----------|---------|
| **Presentation** | React | 18.x |
| | Material UI (MUI) | 5.x |
| | React Router DOM | 6.x |
| | Vite | 5.x |
| | React Hook Form | 7.x |
| | Axios | 1.x |
| **Transport** | Node.js | 18+ LTS |
| | Express.js | 4.x |
| | jsonwebtoken | 9.x |
| | bcrypt | 5.x |
| | mysql2 | 3.x |
| | Winston | 3.x |
| | Helmet | 7.x |
| **Business Logic** | MySQL Stored Procedures | 8.0+ |
| **Data** | MySQL | 8.0+ |

---

## Project Structure

```
pblms/
├── client/                    # React frontend application (Vite + MUI)
├── server/                    # Node.js backend application (Express)
├── database/                  # MySQL schema, stored procedures, views, migrations
├── docs/                      # Project documentation (API ref, data dictionary, runbook)
├── deploy/                    # Deployment configuration (Nginx, PM2, scripts)
├── tests/                     # Integration and unit tests (Jest + Supertest)
├── .env.example               # Environment variable template (all required keys)
├── .gitignore
└── README.md
```

---

## Quick Start — Local Development

### Prerequisites

- **Node.js** 18.x or later
- **MySQL** 8.0 or later
- **npm** 9.x or later
- **Git**

### Setup Steps

1. **Clone the repository:**
   ```bash
   git clone <repository-url>
   cd pblms
   ```

2. **Configure environment variables:**
   ```bash
   cp .env.example server/.env
   # Edit server/.env with your local MySQL credentials and generated JWT secrets
   ```

3. **Set up the database:**
   ```bash
   # Create the database and application user
   mysql -u root -p < database/setup/application_user_grants.sql
   
   # Run migrations
   bash deploy/scripts/db-migrate.sh
   ```

4. **Install backend dependencies and start:**
   ```bash
   cd server
   npm install
   npm run dev
   ```

5. **Install frontend dependencies and start:**
   ```bash
   cd client
   npm install
   npm run dev
   ```

6. **Access the application:**
   - Frontend: [http://localhost:5173](http://localhost:5173)
   - API Health Check: [http://localhost:3000/api/health](http://localhost:3000/api/health)

### Default Admin Credentials
The bootstrap Administrator account is created by database migration `002_seed_admin_user.sql`. Refer to `database/README.md` for the default password (change immediately after first login).

---

## Role-Based Portals

| Portal | URL Path | Role | Primary Responsibilities |
|--------|----------|------|--------------------------|
| Administrator | `/admin` | Administrator | Dashboard, User Management, Master Data, Reports, Audit, Alerts |
| Loader | `/loader` | Loader | Scan & Load bins with pharmaceutical materials |
| Unloader | `/unloader` | Unloader | Scan & Unload bins; record condition |
| Cleaner | `/cleaner` | Cleaner | Scan & Clean bins (standard + reinspection) |
| QA Inspector | `/qa` | QA_Inspector | Scan & Inspect bins via structured QA checklist |

---

## Implementation Phases

| Phase | Description | Status |
|-------|-------------|--------|
| Phase 1 | Project Foundation | In Progress |
| Phase 2 | Authentication and RBAC | Pending |
| Phase 3 | Master Data | Pending |
| Phase 4 | Workflow Engine | Pending |
| Phase 5 | Loading Module | Pending |
| Phase 6 | Unloading Module | Pending |
| Phase 7 | Cleaning Module | Pending |
| Phase 8 | QA Module | Pending |
| Phase 9 | Dashboard | Pending |
| Phase 10 | Reports | Pending |
| Phase 11 | Audit and History | Pending |
| Phase 12 | Testing and Deployment | Pending |

---

## Architecture Principles

1. **All business logic resides in MySQL stored procedures.** Node.js is a thin transport layer only.
2. **Every operational SP follows the pattern:** validate transition → lock → mutate → history → audit → commit.
3. **`Bin_History` and `Audit_Log` are immutable.** No UPDATE or DELETE privileges at the database level.
4. **The `Transition_Master` table IS the workflow.** No hardcoded transitions in application code.
5. **Dual-layer RBAC** — enforced at both Node.js middleware and SP levels independently.
6. **All config via environment variables.** No hardcoded values anywhere.

---

## Documentation

- [Requirements Specification](docs/requirements.md) — Functional and non-functional requirements
- [Design Specification](docs/design.md) — Detailed architecture and design
- [API Reference](docs/api-reference.md) — Complete API endpoint documentation (Phase 12)
- [Database Data Dictionary](docs/database-dictionary.md) — All tables, columns, indexes, and FK relationships (Phase 12)
- [Operational Runbook](docs/runbook.md) — Deployment and operations guide (Phase 12)

---

## License

Proprietary. All rights reserved.

---

*This document is maintained as part of the PBLMS project.*  
*Refer to the specification documents in `docs/` for authoritative requirements and design.*