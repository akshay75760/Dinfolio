# Dinfolio — Complete Technical & Development Design Document

> **Tagline:** *Open one app, record your day in 2–3 minutes, and understand your progress over time.*

| Specification | Selected Choice |
| :--- | :--- |
| **Project Name** | **Dinfolio** (`com.dinfolio` / `dinfolio-api` / `frontEnd`) |
| **Primary Goal** | Private, single-user Progressive Web App (PWA) uniting 5 life domains: daily expenses, activity logging, minimal targets, weekly learning, and self-improvement analytics |
| **Frontend Stack** | React 19 (100% JavaScript `.jsx`) + Vite + Tailwind CSS v4 (Sky-Blue theme, Full Light & Dark Mode) + TanStack Query + Recharts |
| **Backend Stack** | Spring Boot 4.2.0 (Java 21 LTS, Maven) + Spring Security (Stateless JWT) + Spring Data JPA + Multi-DB Engine (PostgreSQL, MySQL, Oracle) |
| **Database Engine** | **Neon Serverless PostgreSQL** (`ep-sweet-heart-bd2v6ejp-pooler.c-8.us-east-2.aws.neon.tech/neondb`) in Cloud; Local MySQL / Oracle supported |
| **Hosting & Cost** | **Vercel** (Frontend: `https://dinfolio.vercel.app/`) + **Render Free Web Service** (Backend Docker: `https://dinfolio-api.onrender.com`) + **Neon Free** (DB) — **₹0/month (No Credit Card)** |
| **Development Status** | **Phase 1: Feature Complete & Live in Production ✅** (Core 5-in-1 MVP Deployed on Vercel + Render + Neon) |
| **Code Architecture** | Backend: Java 21 REST API with layered architecture (Controller, Service, Repository, Entity, DTO) • Frontend: Pure JavaScript `.jsx` modular components |
| **Document Version** | v3.0 (Production Release — Phase 1 Feature Complete; Multi-DB, Light/Dark Theme, Vercel & Render Live, Phase 2 Backlog) |

---

## 1. Product Vision, Philosophy & Core Principles

Most productivity and finance apps specialize in only one domain (expense tracking, habit checklists, journaling, or reading logs). All-in-one customizable tools exist, but they require heavy manual setup and slow multi-step navigation—causing users to abandon them after two weeks.

**Dinfolio** solves this by uniting five personal life domains into one fast, private, zero-cost web app installed directly on your Android home screen and accessible from any laptop browser.

### 1.1 The Five Questions Dinfolio Answers
1. **Finance:** *Where did my money go today and this month?*
2. **Daily Activity:** *What did I actually accomplish today?*
3. **Daily Targets:** *Did I complete my non-negotiable daily commitments?*
4. **Learning:** *What books or technologies did I cover this week?*
5. **Improvement:** *Am I improving compared with last week and last month?*

### 1.2 The Four Non-Negotiable Design Principles
* **Principle 1 — Speed Over Complexity:** Logging an expense or ticking off a daily target takes **2–3 taps (under 5 seconds)**. If entering data feels like filling out a tax form, routine adherence drops.
* **Principle 2 — Consistency via a Useful Home Screen:** The landing screen (**Today Dashboard**) summarizes all five modules in one view so you can complete your entire 2–3 minute nightly check-in without hunting across tabs.
* **Principle 3 — Complete Data Ownership:** Your data stays private under a locked single-user account. The app supports monthly **CSV exports** in Phase 1, followed by a full **JSON database export/restore** utility in Phase 2.
* **Principle 4 — Zero Over-Engineering (Routine First):** *Dinfolio should help you maintain your routine, not become another task you struggle to maintain.* A clean monolith (**React + Spring Boot + PostgreSQL**) is fast, robust, zero-cost to host, and easily maintainable.

### 1.3 The 30-Day Dogfooding Rule
Use the deployed live app on your phone every day for 30 days. Daily usage provides direct friction feedback on which shortcuts and visual analytics add genuine value.

---

## 2. Functional Scope: 5 Modules + Unified Today Dashboard

### 2.1 The 5-in-1 Today Dashboard (Default Home Screen)
Instead of forcing you to open five separate screens every evening, the **Today** screen acts as your single command center powered by one aggregated backend endpoint (`GET /api/v1/dashboard/today`):
* **Finance Strip:** Displays today's total spend, monthly spend vs. monthly budget progress bar, and a quick `+ Expense` modal button.
* **Daily Minimal Targets Checklist:** Shows your recurring daily commitments with instant one-tap check-off and a live progress indicator (e.g., `3 / 4 Done — 75%`).
* **Today's Activity Log:** Displays today's chronological accomplishments with an inline quick-add input (`Tag + Summary`) so you can jot down what you did in seconds.
* **Active Weekly Learning Strip:** Shows the books/tech items scheduled for the **current ISO week** with quick `+1` increment buttons right on the home screen.
* **Improvement Pulse (1-Line Summary):** Compact comparison banner (e.g., *"Spend is 12% lower than last month at this date • Current Target Streak: 6 days"*).

### 2.2 Detailed Module Breakdown

| Module | Purpose | Detailed Capabilities & Status |
| :--- | :--- | :--- |
| **1. Expenses** *(Daily & Monthly)* | Track daily cash outflow and detect monthly spending leaks. | • Fields: `amount` (₹), `category` (`FOOD`, `TRAVEL`, `BILLS`, `SHOPPING`, `HEALTH`, `OTHER`), `payment_mode` (`UPI`, `CASH`, `CARD`, `NETBANKING`), `note`, `spent_date` (defaults to today in IST).<br>• Filter by month (`YYYY-MM`), category, or payment mode.<br>• Edit or delete past entries; view running monthly spend against configurable `monthly_budget`.<br>• **Status:** Complete ✅ |
| **2. Daily Activity Log** *("What I Did Today")* | Lightweight daily record of work and personal output. | • Fields: `log_date`, `tag` (`WORK`, `LEARNING`, `HEALTH`, `PERSONAL`), `summary`, optional `time_slot` (`MORNING`, `AFTERNOON`, `EVENING`).<br>• Browse past dates via a date picker to reflect on where your week went.<br>• **Status:** Complete ✅ |
| **3. Daily Minimal Targets** | Enforce small, non-negotiable daily habits. | • Master Targets with configurable repeat frequencies: `DAILY`, `SPECIFIC_DAYS_OF_WEEK` (e.g. Mon, Wed, Fri), or `ONCE`.<br>• Soft-archive old targets (`is_active = false`) so past historical scores remain accurate.<br>• Computes daily score (`completed / scheduled`), current consecutive streak, and best streak on the backend.<br>• **Status:** Complete ✅ |
| **4. Weekly Reading & Tech Learning** | Track weekly book pages and technical study goals. | • Every item is anchored to the **Monday** of its ISO week (`week_start_date`, e.g., `2026-11-16`).<br>• Fields: `title`, `item_type` (`BOOK`, `TECH`, `COURSE`, `ARTICLE`), `unit_label` (`pages`, `chapters`, `modules`, `hours`), `target_units`, `completed_units`, `status`, `notes`.<br>• Quick `+1` increment buttons for instant progress updates without opening edit modals.<br>• **Status:** Complete ✅ |
| **5. Improvement Charts & Exports** | Visual feedback loop for long-term self-improvement. | • 4 focused Recharts visualizations: Category Spend Donut, 30-Day Daily Expense Bar Chart, GitHub-Style Target Consistency Heatmap, and 6-Week Learning Coverage Bar Chart.<br>• Month-over-month deltas and streaming CSV backup export.<br>• **Status:** Complete ✅ |

---

## 3. System Architecture & ₹0 Cloud Infrastructure

### 3.1 Three-Tier Cloud Topology
To run **React + Spring Boot + PostgreSQL** permanently at **₹0/month with no credit card**, each tier runs on its strongest free-tier platform:

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                          CLIENT LAYER (Anywhere)                        │
│  Android Smartphone (Installed Chrome PWA)  •  Desktop / Laptop Browser │
│  • Full Light & Dark Theme Support (Sky-Blue Accent #0284c7)            │
│  • Immediate Wake-Up Ping (GET /api/v1/health) on App Launch            │
└───────────────────────────────────┬─────────────────────────────────────┘
                                    │ HTTPS (Static Assets / PWA Shell)
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    FRONTEND HOSTING — VERCEL HOBBY (₹0)                 │
│  • URL: https://dinfolio.vercel.app/                                    │
│  • React 19 (.jsx) + Vite + Tailwind CSS v4 + Recharts                  │
│  • vercel.json SPA URL Rewrites for clean direct browser routing        │
│  • Always-on Global CDN • 100 GB bandwidth/month • Auto Git Deploys     │
└───────────────────────────────────┬─────────────────────────────────────┘
                                    │ HTTPS REST JSON + Bearer JWT
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                 BACKEND API — RENDER FREE WEB SERVICE (₹0)              │
│  • URL: https://dinfolio-api.onrender.com                               │
│  • Spring Boot 4.2.0 (Java 21 LTS) inside Multi-Stage Alpine Docker     │
│  • 750 free hrs/mo • 512 MB RAM (Optimized Container Support flags)     │
│  • Dynamic CORS Configuration (Vercel domains, LAN IPs, Localhost)      │
└───────────────────────────────────┬─────────────────────────────────────┘
                                    │ Pooled JDBC over TLS (?sslmode=require)
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│               DATABASE — NEON SERVERLESS POSTGRESQL (₹0)                │
│  • Pooled URL: ep-sweet-heart-bd2v6ejp-pooler.c-8.us-east-2.aws...      │
│  • PostgreSQL 16+ • 1 GB Storage • 100 CU-hrs/month (Locked at 0.25 CU) │
│  • Auto-pauses after 5 min idle • Auto-wakes transparently in ~0.5–2s   │
└─────────────────────────────────────────────────────────────────────────┘
```

### 3.2 Free-Tier Quota Analysis & Infrastructure Guardrails

| Tier | Provider & Plan | Free Allowance | Idle Behavior | Critical Guardrail |
| :--- | :--- | :--- | :--- | :--- |
| **Frontend** | Vercel Hobby | 100 GB/mo bandwidth, free SSL, automatic GitHub CI/CD | Always-on CDN (instant load) | `vercel.json` rewrite (`"source": "/(.*)", "destination": "/index.html"`) prevents 404s on refresh. |
| **Backend** | Render Free Web Service | 750 hrs/mo, 512 MB RAM, Docker container support | Sleeps after **15 min** of zero HTTP requests (~45s cold wake) | Multi-stage Docker build using `eclipse-temurin:21-jre-alpine` with `-XX:MaxRAMPercentage=75.0`. |
| **Database** | Neon Free Tier | 1 GB storage, 100 CU-hrs/mo, never expires | Auto-pauses after **5 min** of zero queries (~0.5–2s wake) | Uses `-pooler` connection string. HikariCP configured to retire idle sockets before cutoff. |

---

## 4. Database Architecture & Multi-DB Engine

### 4.1 Multi-DB Design Philosophy
Dinfolio is architected with complete database flexibility. Rather than hard-coding vendor-specific migrations, the application supports:
1. **Cloud Production:** Neon Serverless PostgreSQL (`org.postgresql.Driver`)
2. **Local MySQL:** MySQL 8.0+ (`com.mysql.cj.jdbc.Driver`)
3. **Local Oracle:** Oracle Database 21c/23c (`oracle.jdbc.OracleDriver`)

Switching databases requires only toggling the active block in [application.properties](file:///d:/Projects/Tracker/dinfolio-api/src/main/resources/application.properties) or setting environment variables on Render.

### 4.2 Schema Evolution Strategy
* **Zero-Friction Auto-Update:** `spring.jpa.hibernate.ddl-auto=update` dynamically synchronizes tables and column additions across PostgreSQL, MySQL, and Oracle.
* **Master Reference Schema:** A single canonical [schema.sql](file:///d:/Projects/Tracker/schema.sql) serves as the ground-truth reference for table structures, indices, and constraints.

### 4.3 Key Data Modeling Rules
1. **Exact Decimal Currency (`NUMERIC(10,2)`):** Mapped to Java `BigDecimal` to ensure zero precision drift for rupee/paise arithmetic.
2. **Explicit IST `DATE` Columns (`Asia/Kolkata`):** Every domain record stores an explicit logical `DATE` column (`spent_date`, `log_date`, `completed_date`, `week_start_date`) alongside audit timestamps to prevent timezone shifts across midnight.
3. **Soft-Archiving Targets:** Habits use `is_active BOOLEAN` rather than hard `DELETE`, ensuring past historical streaks and scores remain accurate.
4. **Idempotent Daily Toggle Constraint:** `target_completions` enforces `UNIQUE (target_id, completed_date)` to prevent duplicate check-offs on network lag.
5. **ISO Monday Anchoring:** `weekly_learning_items.week_start_date` always normalizes to the Monday of the ISO week, making weekly progress comparisons straightforward.

---

## 5. Backend Architecture & Security (Spring Boot 4.2.0)

### 5.1 Layered Monolith Architecture
```text
dinfolio-api/src/main/java/com/dinfolio/
├── config/              # SecurityConfig, CorsConfig, DateUtil
├── controller/          # Auth, Expense, Target, DailyLog, Learning, Dashboard, Analytics
├── dto/                 # Request/Response records and payload objects
├── entity/              # User, Expense, DailyTarget, TargetCompletion, DailyLog, WeeklyLearningItem
├── repository/          # Spring Data JPA repositories with custom derived & JPQL queries
├── security/            # JwtService, JwtAuthenticationFilter, UserDetailsServiceImpl
└── service/             # Domain business logic (Streak calculation, aggregates, CSV generation)
```

### 5.2 Stateless JWT Authentication Flow
* User registers or logs in via `/api/v1/auth/login`.
* Server validates credentials using `BCryptPasswordEncoder` and returns a signed HMAC-SHA256 JWT containing username and user ID claims (14-day expiration).
* Client stores JWT in `localStorage` and attaches `Authorization: Bearer <token>` to all API requests via an Axios request interceptor.
* Registration is gated by `APP_ALLOW_SIGNUP=true/false` to lock public registrations once your personal account is created.

### 5.3 Dynamic CORS Configuration
`CorsConfig.java` enables secure cross-origin requests for:
* `https://dinfolio.vercel.app`
* All Vercel preview deployments (`https://*.vercel.app`)
* Local development environments (`http://localhost:5173`, `http://localhost:3000`)
* LAN IP addresses for mobile browser testing over local Wi-Fi.

---

## 6. Frontend Architecture & Design System (React 19)

### 6.1 Design System & Theme Engine
* **Pure JavaScript (`.jsx`):** Rapid, lightweight component structure without TypeScript build overhead.
* **Palette:** Sky Blue primary accent (`sky-500` / `sky-600` / `#0284c7`).
* **Theme Context (`ThemeContext.jsx`):**
  * **Light Mode:** High-contrast crisp styling with light gray background (`#f1f5f9`), clean white cards (`#ffffff`), subtle borders (`#e2e8f0`), and dark charcoal text (`#0f172a`).
  * **Dark Mode:** Deep slate background (`#0f172a`), slate cards (`#1e293b`), and light text (`#f8fafc`).
  * Persisted in `localStorage` with system preference detection fallback.

### 6.2 Component Structure

```text
frontEnd/src/
├── api/
│   └── apiClient.js           # Axios instance with JWT interceptor & 70s timeout
├── components/
│   ├── Layout.jsx             # Top bar + Desktop Nav / Mobile Bottom Nav + Theme Toggle
│   └── Modal.jsx              # Reusable modal dialogs for item creation/editing
├── context/
│   ├── AuthContext.jsx        # JWT state, login, register, logout, user profile
│   └── ThemeContext.jsx       # Light/Dark mode state and toggle
├── pages/
│   ├── LoginPage.jsx          # Login & registration forms with signup toggle check
│   ├── TodayDashboard.jsx     # Unified 5-in-1 Daily Command Center
│   ├── ExpenseTracker.jsx     # Monthly expenses, category pills, budget meter, CRUD
│   ├── HabitTracker.jsx       # Master targets, scheduling, streaks, daily check-offs
│   ├── DailyActivityLog.jsx   # Chronological activity timeline with date navigation
│   ├── WeeklyLearningTracker.jsx # ISO Monday week switcher, +1 buttons, resource targets
│   └── AnalyticsOverview.jsx  # 4 Recharts visual graphs + streaming CSV export
├── App.jsx                    # Route definitions and PrivateRoute wrapper
└── main.jsx                   # React 19 root mount with Context Providers
```

---

## 7. Implementation Status: Phase 1 Complete ✅

Phase 1 development is **100% complete, fully verified, and live in production**.

### Completed Deliverables Matrix

| Component | Scope | Verification Status |
| :--- | :--- | :--- |
| **Auth & Security** | Stateless JWT authentication, password hashing, CORS, signup gate | Verified & Live ✅ |
| **Expenses** | Full CRUD, category filters, payment modes, monthly budget progress bar | Verified & Live ✅ |
| **Habits & Targets** | Master target management, schedule frequencies (Daily, Days of Week, Once), streak calculator, daily check-offs | Verified & Live ✅ |
| **Daily Activity Log** | Chronological logs, tags (`WORK`, `LEARNING`, `HEALTH`, `PERSONAL`), time slots, date picker | Verified & Live ✅ |
| **Weekly Learning** | ISO Monday anchoring, item types, unit labels, target vs completed, `+1` fast increment buttons | Verified & Live ✅ |
| **5-in-1 Dashboard** | `/api/v1/dashboard/today` endpoint uniting all 5 domains on one fast nightly check-in screen | Verified & Live ✅ |
| **Analytics & Export** | Spend Donut, Daily Expense Bar, Target Heatmap, Learning Coverage Bar, Month-over-Month deltas, CSV export | Verified & Live ✅ |
| **Theme & UX** | Full Light & Dark themes with Sky-Blue palette, responsive mobile bottom nav & desktop header | Verified & Live ✅ |
| **Production Infra** | Vercel SPA frontend, Render Docker backend, Neon Serverless PostgreSQL | Deployed & Live ✅ |

---

## 8. Phase 2 Feature Roadmap & Architectural Backlog

With Phase 1 live in production, Phase 2 focuses on communication, social authentication, resilience, and advanced domain intelligence:

### 1. SMTP & Email Infrastructure
* **Email Service Integration**: Support for **Resend** (3,000 free emails/month API) or **Gmail App Password** (500 emails/day SMTP relay).
* **Password Reset Flow**: Cryptographically secure 6-digit OTP or signed reset tokens with a 15-minute expiration time.
* **Email Verification**: Optional verification toggle (`APP_EMAIL_VERIFICATION_REQUIRED`) to prevent spam signups.
* **Sunday Recap Digest**: Automated weekly summary email reviewing total spending, habit streak achievements, and learning hours.

### 2. OAuth 2.0 Social Sign-In
* **Providers**: Google OAuth 2.0 (primary) and GitHub OAuth (developer focus).
* **Stateless JWT Alignment**: OAuth authorization code exchanged on backend $\rightarrow$ User profile linked or created $\rightarrow$ Dinfolio stateless JWT returned to frontend URL callback $\rightarrow$ Stored in `localStorage`.
* **Account Merging**: Seamlessly links OAuth identities to existing email accounts without data duplication.

### 3. Chart Resilience & Manual Loading Controls
* **Manual Chart Reload Action**: Dedicated refresh button on each chart card to re-fetch analytics data on demand without full-page reloads.
* **Render Cold-Start Protection**: Shimmer loading skeletons mimicking chart layout during initial 45-second container boot times.
* **Optional "Click to Load" Mode**: Toggle in settings to defer loading heavy Recharts visualizations on mobile connections.
* **Component Error Boundaries**: Graceful inline fallback cards with retry buttons preventing view-level crashes.

### 4. Advanced 5-Domain Expansions
* **Budget Thresholds & Alerts**: Category-specific monthly budget caps (e.g. Food: ₹5,000) with visual warning meters.
* **Streak Freeze Passes**: Allow 1 intentional skip day per week to maintain habit momentum without breaking streaks on planned rest days.
* **The "Dinfolio Daily Score" (0–100)**: Composite index evaluating habit completion, budget discipline, activity logging, and learning progress.
* **Full Data Ownership Backup**: 1-click full database JSON export and JSON restore utility.

### 5. Enhanced Security, 24-Hour Sessions & Field-Level Encryption
* **24-Hour Session Lifetime**:
  * Set JWT token expiration strictly to **24 hours** (`app.jwt-expiration-hours=24`), giving users an effortless single-login check-in window per day.
  * Graceful session expiration handling: auto-redirects to login with a session expired prompt when token elapses.
* **Encrypted Username & Credentials at Rest**:
  * Passwords secured via strong salted one-way hashing (BCrypt/Argon2).
  * Usernames and sensitive personal identifiers stored in encrypted format at rest in the database using AES-256 (GCM mode) via JPA Attribute Converters (`@Convert(converter = EncryptedStringConverter.class)`).
* **Environment-Injected Master Encryption Key (`APP_ENCRYPTION_KEY`)**:
  * Master AES encryption secret supplied purely via environment variables in Render/production.
  * Ensures raw database dumps and SQL backups remain completely unreadable without the runtime environment encryption key.

### 6. Private Repository & Pre-Built Fat JAR Deployment Strategy
* **Private Repository Migration**:
  * Transition GitHub repository to **Private** to ensure source code, database architectures, and API endpoints remain strictly private.
  * Re-authorize Render and Vercel GitHub apps for seamless private repo continuous deployment.
* **Pre-Built Fat JAR Dockerfile Deployment**:
  * Skip containerized Maven compilation inside Render's 512MB RAM free-tier container to eliminate build times and prevent compilation memory pressure.
  * Package the fat JAR locally or via CI/release (`./mvnw clean package -DskipTests` -> 76.6 MB standalone fat JAR).
  * Ultra-lean, single-stage Dockerfile directly running the pre-built JAR with externalized `application.properties`:
    ```dockerfile
    FROM eclipse-temurin:21-jre-alpine
    WORKDIR /app
    COPY dinfolio-api/target/dinfolio-api-0.0.1-SNAPSHOT.jar app.jar
    COPY dinfolio-api/src/main/resources/application.properties /app/application.properties
    ENV PORT=8080
    EXPOSE 8080
    ENTRYPOINT ["java", "-XX:+UseContainerSupport", "-XX:MaxRAMPercentage=75.0", "-jar", "app.jar", "--spring.config.additional-location=file:/app/application.properties"]
    ```
  * **Key Advantages**: Deployment finishes in under 10 seconds (vs 3–4 minutes for Maven builds) and consumes zero compilation CPU/RAM on Render.

---

## 9. Production Deployment Runbook

### Step 1 — Database Configuration (Neon)
1. In Neon Console, create project `dinfolio` (or use existing endpoint).
2. Set compute to `0.25 CU` with 5-minute auto-suspend.
3. Use the pooled connection string:
   `jdbc:postgresql://<endpoint>-pooler.<region>.aws.neon.tech/neondb?sslmode=require`

### Step 2 — Backend Deployment (Render)
1. Push repository to GitHub `main`.
2. In Render, create **Web Service** from GitHub repo.
3. Configure settings:
   * **Root Directory**: `dinfolio-api` (or leave blank when using root `Dockerfile`)
   * **Dockerfile Path**: `Dockerfile`
   * **Instance Type**: Free
4. Set Environment Variables:
   * `DB_TYPE` = `PostgreSQL`
   * `DB_DRIVER` = `org.postgresql.Driver`
   * `DB_URL` = *(Neon pooled JDBC URL)*
   * `DB_USERNAME` = `neondb_owner`
   * `DB_PASSWORD` = *(Neon password)*
   * `FRONTEND_URL` = `https://dinfolio.vercel.app`
   * `APP_ALLOW_SIGNUP` = `true` *(set to `false` after creating your account)*
   * `JWT_SECRET` = *(random 32+ character string)*

### Step 3 — Frontend Deployment (Vercel)
1. Import repository into Vercel.
2. Root Directory: `frontEnd`
3. Environment Variables:
   * `VITE_API_BASE_URL`: `https://dinfolio-api.onrender.com`
4. Confirm `vercel.json` rewrite is in place to support client-side routing on page refresh.

### Step 4 — Account Lock & Mobile Install
1. Register your personal account at `https://dinfolio.vercel.app/`.
2. In Render environment settings, change `APP_ALLOW_SIGNUP` to `false` to permanently lock public registration.
3. On Chrome (Android), tap **Three dots $\rightarrow$ Add to Home Screen $\rightarrow$ Install** to run Dinfolio as a native full-screen app.
