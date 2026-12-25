
-- =====================================================================================
-- DINFOLIO — ALL-IN-ONE MANUAL DATABASE SCHEMA SCRIPT
-- =====================================================================================
-- Purpose:
-- If any table does not exist in your database, execute the corresponding SQL block
-- below manually in your DB client (pgAdmin, DBeaver, MySQL Workbench, SQL Developer, psql).
--
-- Contents:
--   1. POSTGRESQL SCHEMA (Local PostgreSQL, Neon Serverless, Supabase, RDS)
--   2. MYSQL SCHEMA (MySQL 8.0+, MariaDB)
--   3. ORACLE DATABASE SCHEMA (Oracle 19c, 21c, 23ai, Oracle Cloud ATP)
-- =====================================================================================


-- =====================================================================================
-- 1. POSTGRESQL DDL (Copy and execute for PostgreSQL / Neon)
-- =====================================================================================

-- 1.1 Users (Owner account)
CREATE TABLE IF NOT EXISTS users (
    id             BIGSERIAL PRIMARY KEY,
    email          VARCHAR(150) UNIQUE NOT NULL,
    password_hash  VARCHAR(255) NOT NULL,
    full_name      VARCHAR(100) NOT NULL,
    monthly_budget NUMERIC(10,2) NOT NULL DEFAULT 0.00 CHECK (monthly_budget >= 0),
    tiffin_rate    NUMERIC(10,2) DEFAULT 70.00,
    dues_unlocked  BOOLEAN DEFAULT FALSE,
    created_at     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- 1.2 Expenses (Daily and monthly tracking)
CREATE TABLE IF NOT EXISTS expenses (
    id           BIGSERIAL PRIMARY KEY,
    user_id      BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    amount       NUMERIC(10,2) NOT NULL CHECK (amount > 0),
    category     VARCHAR(50) NOT NULL, -- FOOD, TRAVEL, BILLS, SHOPPING, HEALTH, OTHER
    payment_mode VARCHAR(30) NOT NULL, -- UPI, CASH, CARD, NETBANKING
    note         VARCHAR(255),
    spent_date   DATE NOT NULL,
    created_at   TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_expenses_user_date ON expenses(user_id, spent_date DESC);
CREATE INDEX IF NOT EXISTS idx_expenses_user_cat  ON expenses(user_id, category, spent_date DESC);

-- 1.3 Daily Activity Log ("What I Did Today")
CREATE TABLE IF NOT EXISTS daily_logs (
    id         BIGSERIAL PRIMARY KEY,
    user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    log_date   DATE NOT NULL,
    tag        VARCHAR(40) NOT NULL, -- WORK, LEARNING, HEALTH, PERSONAL
    summary    TEXT NOT NULL,
    time_slot  VARCHAR(20),          -- MORNING, AFTERNOON, EVENING
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_daily_logs_user_date ON daily_logs(user_id, log_date DESC);

-- 1.4 Daily Minimal Targets (Master definitions)
CREATE TABLE IF NOT EXISTS daily_targets (
    id           BIGSERIAL PRIMARY KEY,
    user_id      BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title        VARCHAR(120) NOT NULL,
    category     VARCHAR(40),
    frequency    VARCHAR(20) NOT NULL DEFAULT 'DAILY', -- DAILY, SPECIFIC_DAYS, ONCE
    days_of_week VARCHAR(100) DEFAULT 'MON,TUE,WED,THU,FRI,SAT,SUN',
    target_date  DATE,
    is_active    BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order   INT NOT NULL DEFAULT 0,
    created_at   TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_daily_targets_active ON daily_targets(user_id, is_active);

-- 1.5 Target Completions (Daily check-offs)
CREATE TABLE IF NOT EXISTS target_completions (
    id             BIGSERIAL PRIMARY KEY,
    target_id      BIGINT NOT NULL REFERENCES daily_targets(id) ON DELETE CASCADE,
    user_id        BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    completed_date DATE NOT NULL,
    is_completed   BOOLEAN NOT NULL DEFAULT TRUE,
    updated_at     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_target_day UNIQUE (target_id, completed_date)
);
CREATE INDEX IF NOT EXISTS idx_target_comp_user_date ON target_completions(user_id, completed_date DESC);

-- 1.6 Weekly Reading & Tech Learning Items
CREATE TABLE IF NOT EXISTS weekly_learning_items (
    id              BIGSERIAL PRIMARY KEY,
    user_id         BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    week_start_date DATE NOT NULL,        -- ISO Monday (YYYY-MM-DD)
    title           VARCHAR(180) NOT NULL,
    item_type       VARCHAR(20) NOT NULL, -- BOOK, TECH, COURSE, ARTICLE
    unit_label      VARCHAR(30) NOT NULL, -- pages, chapters, modules, hours
    target_units    INT NOT NULL CHECK (target_units > 0),
    completed_units INT NOT NULL DEFAULT 0 CHECK (completed_units >= 0),
    status          VARCHAR(20) NOT NULL DEFAULT 'IN_PROGRESS', -- PLANNED, IN_PROGRESS, DONE
    notes           TEXT,
    updated_at      TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_learning_user_week ON weekly_learning_items(user_id, week_start_date DESC);

-- 1.7 Monthly Budgets (Per-month independent budget limits)
CREATE TABLE IF NOT EXISTS monthly_budgets (
    id           BIGSERIAL PRIMARY KEY,
    user_id      BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    budget_month VARCHAR(7) NOT NULL, -- YYYY-MM
    amount       NUMERIC(10,2) NOT NULL DEFAULT 0.00 CHECK (amount >= 0),
    updated_at   TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_monthly_budget_user_month UNIQUE (user_id, budget_month)
);

-- 1.8 Tiffin Entries (Monthly Lunch & Dinner tracking)
CREATE TABLE IF NOT EXISTS tiffin_entries (
    id              BIGSERIAL PRIMARY KEY,
    user_id         BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    entry_date      DATE NOT NULL,
    lunch_received  BOOLEAN NOT NULL DEFAULT FALSE,
    lunch_time      VARCHAR(10),
    lunch_note      VARCHAR(150),
    lunch_price     NUMERIC(10,2),
    dinner_received BOOLEAN NOT NULL DEFAULT FALSE,
    dinner_time     VARCHAR(10),
    dinner_note     VARCHAR(150),
    dinner_price    NUMERIC(10,2),
    updated_at      TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_tiffin_user_date UNIQUE (user_id, entry_date)
);

-- 1.9 Recurring Bills (Fixed monthly bills)
CREATE TABLE IF NOT EXISTS recurring_bills (
    id                BIGSERIAL PRIMARY KEY,
    user_id           BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title             VARCHAR(120) NOT NULL,
    amount            NUMERIC(10,2) NOT NULL CHECK (amount > 0),
    category          VARCHAR(50) NOT NULL,
    payment_mode      VARCHAR(30) NOT NULL,
    due_day           INT NOT NULL DEFAULT 1,
    last_logged_month VARCHAR(7),
    created_at        TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- 1.10 Dues & Repayments (Isolated from Expenses)
CREATE TABLE IF NOT EXISTS dues (
    id               BIGSERIAL PRIMARY KEY,
    user_id          BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type             VARCHAR(20) NOT NULL, -- TO_PAY, TO_RECEIVE
    person_name      VARCHAR(120) NOT NULL,
    amount           NUMERIC(10,2) NOT NULL CHECK (amount > 0),
    transaction_date DATE NOT NULL,
    due_date         DATE,
    payment_mode     VARCHAR(30) NOT NULL,
    description      VARCHAR(255),
    created_at       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_dues_user_date ON dues(user_id, transaction_date DESC);

CREATE TABLE IF NOT EXISTS due_repayments (
    id             BIGSERIAL PRIMARY KEY,
    due_id         BIGINT NOT NULL REFERENCES dues(id) ON DELETE CASCADE,
    user_id        BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    amount         NUMERIC(10,2) NOT NULL CHECK (amount > 0),
    repayment_date DATE NOT NULL,
    payment_mode   VARCHAR(30) NOT NULL,
    note           VARCHAR(255),
    record_type    VARCHAR(20) DEFAULT 'REPAYMENT',
    created_at     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_due_repayments_due ON due_repayments(due_id, repayment_date DESC);

-- 1.11 EMI Plans & Monthly Payments (Isolated from Expenses)
CREATE TABLE IF NOT EXISTS emi_plans (
    id             BIGSERIAL PRIMARY KEY,
    user_id        BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title          VARCHAR(120) NOT NULL,
    monthly_amount NUMERIC(10,2) NOT NULL CHECK (monthly_amount > 0),
    start_month    VARCHAR(7) NOT NULL, -- YYYY-MM
    total_months   INT NOT NULL CHECK (total_months > 0),
    due_day        INT NOT NULL DEFAULT 5,
    payment_mode   VARCHAR(30) NOT NULL,
    description    VARCHAR(255),
    created_at     TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS emi_payments (
    id         BIGSERIAL PRIMARY KEY,
    emi_id     BIGINT NOT NULL REFERENCES emi_plans(id) ON DELETE CASCADE,
    user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    paid_month VARCHAR(7) NOT NULL,
    paid_date  DATE NOT NULL,
    amount     NUMERIC(10,2) NOT NULL CHECK (amount > 0),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_emi_payment_month UNIQUE (emi_id, paid_month)
);

-- 1.12 Custom Expense Categories
CREATE TABLE IF NOT EXISTS expense_categories (
    id         BIGSERIAL PRIMARY KEY,
    user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name       VARCHAR(50) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_exp_cat_user_name UNIQUE (user_id, name)
);

-- 1.13 Savings Goals & Transactions (Isolated from Expenses)
CREATE TABLE IF NOT EXISTS savings_goals (
    id            BIGSERIAL PRIMARY KEY,
    user_id       BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name          VARCHAR(120) NOT NULL,
    target_amount NUMERIC(12,2) NOT NULL CHECK (target_amount > 0),
    deadline      DATE,
    category      VARCHAR(50) NOT NULL,
    description   VARCHAR(255),
    status        VARCHAR(20) NOT NULL DEFAULT 'ACTIVE', -- ACTIVE, COMPLETED, ARCHIVED
    created_at    TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_savings_goals_user_status ON savings_goals(user_id, status);

CREATE TABLE IF NOT EXISTS savings_transactions (
    id               BIGSERIAL PRIMARY KEY,
    goal_id          BIGINT NOT NULL REFERENCES savings_goals(id) ON DELETE CASCADE,
    user_id          BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type             VARCHAR(20) NOT NULL, -- CONTRIBUTION, WITHDRAWAL
    amount           NUMERIC(12,2) NOT NULL CHECK (amount > 0),
    transaction_date DATE NOT NULL,
    payment_mode     VARCHAR(30) NOT NULL,
    note             VARCHAR(255),
    created_at       TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_savings_tx_goal_date ON savings_transactions(goal_id, transaction_date DESC);
CREATE INDEX IF NOT EXISTS idx_savings_tx_user_date ON savings_transactions(user_id, transaction_date DESC);

-- 1.14 Weekly Life Reviews (Personal reflections per Monday-start week)
CREATE TABLE IF NOT EXISTS weekly_reviews (
    id                   BIGSERIAL PRIMARY KEY,
    user_id              BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    week_start_date      DATE NOT NULL,
    went_well            VARCHAR(2000),
    lessons_learned      VARCHAR(2000),
    challenges           VARCHAR(2000),
    improvements         VARCHAR(2000),
    next_week_priorities VARCHAR(2000),
    personal_notes       VARCHAR(2000),
    satisfaction_rating  INT,
    created_at           TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at           TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_weekly_review_user_week UNIQUE (user_id, week_start_date)
);
CREATE INDEX IF NOT EXISTS idx_weekly_reviews_user_week ON weekly_reviews(user_id, week_start_date DESC);

-- 1.15 Unified Calendar Personal Events (Module events are generated dynamically)
CREATE TABLE IF NOT EXISTS calendar_events (
    id          BIGSERIAL PRIMARY KEY,
    user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title       VARCHAR(140) NOT NULL,
    description VARCHAR(500),
    start_date  DATE NOT NULL,
    start_time  VARCHAR(10),
    end_date    DATE NOT NULL,
    end_time    VARCHAR(10),
    category    VARCHAR(40) NOT NULL DEFAULT 'PERSONAL',
    completed   BOOLEAN NOT NULL DEFAULT FALSE,
    created_at  TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_calendar_events_user_dates ON calendar_events(user_id, start_date, end_date);

-- 1.16 Offline-First Synchronization Metadata (PostgreSQL)
CREATE TABLE IF NOT EXISTS user_sync_state (
    user_id       BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    latest_seq    BIGINT NOT NULL DEFAULT 0,
    min_valid_seq BIGINT NOT NULL DEFAULT 0,
    updated_at    TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sync_change_log (
    id             BIGSERIAL PRIMARY KEY,
    user_id        BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    sync_seq       BIGINT NOT NULL,
    module_name    VARCHAR(40) NOT NULL,
    record_id      BIGINT NOT NULL,
    operation_type VARCHAR(20) NOT NULL,
    record_version BIGINT NOT NULL DEFAULT 1,
    modified_at    TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sync_log_user_seq ON sync_change_log(user_id, sync_seq);

CREATE TABLE IF NOT EXISTS sync_idempotency (
    id                BIGSERIAL PRIMARY KEY,
    user_id           BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    client_id         VARCHAR(80),
    operation_id      VARCHAR(80) NOT NULL,
    module_name       VARCHAR(40) NOT NULL,
    server_record_id  BIGINT,
    resulting_version BIGINT,
    status            VARCHAR(30) NOT NULL DEFAULT 'APPLIED',
    created_at        TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_sync_idemp_user_op UNIQUE (user_id, operation_id)
);



-- =====================================================================================
-- 2. MYSQL DDL (Copy and execute for MySQL / MariaDB)
-- =====================================================================================

-- 2.1 Users (Owner account)
CREATE TABLE IF NOT EXISTS users (
    id             BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    email          VARCHAR(150) NOT NULL UNIQUE,
    password_hash  VARCHAR(255) NOT NULL,
    full_name      VARCHAR(100) NOT NULL,
    monthly_budget DECIMAL(10,2) NOT NULL DEFAULT 0.00 CHECK (monthly_budget >= 0),
    created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2.2 Expenses (Daily and monthly tracking)
CREATE TABLE IF NOT EXISTS expenses (
    id           BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id      BIGINT NOT NULL,
    amount       DECIMAL(10,2) NOT NULL CHECK (amount > 0),
    category     VARCHAR(50) NOT NULL,
    payment_mode VARCHAR(30) NOT NULL,
    note         VARCHAR(255),
    spent_date   DATE NOT NULL,
    created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_expenses_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_expenses_user_date (user_id, spent_date DESC),
    INDEX idx_expenses_user_cat  (user_id, category, spent_date DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2.3 Daily Activity Log ("What I Did Today")
CREATE TABLE IF NOT EXISTS daily_logs (
    id         BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id    BIGINT NOT NULL,
    log_date   DATE NOT NULL,
    tag        VARCHAR(40) NOT NULL,
    summary    TEXT NOT NULL,
    time_slot  VARCHAR(20),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_daily_logs_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_daily_logs_user_date (user_id, log_date DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2.4 Daily Minimal Targets (Master definitions)
CREATE TABLE IF NOT EXISTS daily_targets (
    id           BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id      BIGINT NOT NULL,
    title        VARCHAR(120) NOT NULL,
    category     VARCHAR(40),
    frequency    VARCHAR(20) NOT NULL DEFAULT 'DAILY',
    days_of_week VARCHAR(100) DEFAULT 'MON,TUE,WED,THU,FRI,SAT,SUN',
    target_date  DATE,
    is_active    BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order   INT NOT NULL DEFAULT 0,
    created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_daily_targets_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_daily_targets_active (user_id, is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2.5 Target Completions (Daily check-offs)
CREATE TABLE IF NOT EXISTS target_completions (
    id             BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    target_id      BIGINT NOT NULL,
    user_id        BIGINT NOT NULL,
    completed_date DATE NOT NULL,
    is_completed   BOOLEAN NOT NULL DEFAULT TRUE,
    updated_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT uq_target_day UNIQUE (target_id, completed_date),
    CONSTRAINT fk_target_comp_target FOREIGN KEY (target_id) REFERENCES daily_targets(id) ON DELETE CASCADE,
    CONSTRAINT fk_target_comp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_target_comp_user_date (user_id, completed_date DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2.6 Weekly Reading & Tech Learning Items
CREATE TABLE IF NOT EXISTS weekly_learning_items (
    id              BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id         BIGINT NOT NULL,
    week_start_date DATE NOT NULL,
    title           VARCHAR(180) NOT NULL,
    item_type       VARCHAR(20) NOT NULL,
    unit_label      VARCHAR(30) NOT NULL,
    target_units    INT NOT NULL CHECK (target_units > 0),
    completed_units INT NOT NULL DEFAULT 0 CHECK (completed_units >= 0),
    status          VARCHAR(20) NOT NULL DEFAULT 'IN_PROGRESS',
    notes           TEXT,
    updated_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_learning_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_learning_user_week (user_id, week_start_date DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2.7 Savings Goals & Transactions (Isolated from Expenses)
CREATE TABLE IF NOT EXISTS savings_goals (
    id            BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id       BIGINT NOT NULL,
    name          VARCHAR(120) NOT NULL,
    target_amount DECIMAL(12,2) NOT NULL CHECK (target_amount > 0),
    deadline      DATE,
    category      VARCHAR(50) NOT NULL,
    description   VARCHAR(255),
    status        VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_savings_goals_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_savings_goals_user_status (user_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS savings_transactions (
    id               BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    goal_id          BIGINT NOT NULL,
    user_id          BIGINT NOT NULL,
    type             VARCHAR(20) NOT NULL,
    amount           DECIMAL(12,2) NOT NULL CHECK (amount > 0),
    transaction_date DATE NOT NULL,
    payment_mode     VARCHAR(30) NOT NULL,
    note             VARCHAR(255),
    created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_savings_tx_goal FOREIGN KEY (goal_id) REFERENCES savings_goals(id) ON DELETE CASCADE,
    CONSTRAINT fk_savings_tx_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_savings_tx_goal_date (goal_id, transaction_date DESC),
    INDEX idx_savings_tx_user_date (user_id, transaction_date DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2.8 Weekly Life Reviews
CREATE TABLE IF NOT EXISTS weekly_reviews (
    id                   BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id              BIGINT NOT NULL,
    week_start_date      DATE NOT NULL,
    went_well            VARCHAR(2000),
    lessons_learned      VARCHAR(2000),
    challenges           VARCHAR(2000),
    improvements         VARCHAR(2000),
    next_week_priorities VARCHAR(2000),
    personal_notes       VARCHAR(2000),
    satisfaction_rating  INT,
    created_at           TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at           TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT uq_weekly_review_user_week UNIQUE (user_id, week_start_date),
    CONSTRAINT fk_weekly_reviews_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_weekly_reviews_user_week (user_id, week_start_date DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2.9 Unified Calendar Personal Events
CREATE TABLE IF NOT EXISTS calendar_events (
    id          BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id     BIGINT NOT NULL,
    title       VARCHAR(140) NOT NULL,
    description VARCHAR(500),
    start_date  DATE NOT NULL,
    start_time  VARCHAR(10),
    end_date    DATE NOT NULL,
    end_time    VARCHAR(10),
    category    VARCHAR(40) NOT NULL DEFAULT 'PERSONAL',
    completed   BOOLEAN NOT NULL DEFAULT FALSE,
    created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_calendar_events_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_calendar_events_user_dates (user_id, start_date, end_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2.10 Offline-First Synchronization Metadata (MySQL)
CREATE TABLE IF NOT EXISTS user_sync_state (
    user_id       BIGINT NOT NULL PRIMARY KEY,
    latest_seq    BIGINT NOT NULL DEFAULT 0,
    min_valid_seq BIGINT NOT NULL DEFAULT 0,
    updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_sync_state_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sync_change_log (
    id             BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id        BIGINT NOT NULL,
    sync_seq       BIGINT NOT NULL,
    module_name    VARCHAR(40) NOT NULL,
    record_id      BIGINT NOT NULL,
    operation_type VARCHAR(20) NOT NULL,
    record_version BIGINT NOT NULL DEFAULT 1,
    modified_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_sync_log_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    INDEX idx_sync_log_user_seq (user_id, sync_seq)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sync_idempotency (
    id                BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id           BIGINT NOT NULL,
    client_id         VARCHAR(80),
    operation_id      VARCHAR(80) NOT NULL,
    module_name       VARCHAR(40) NOT NULL,
    server_record_id  BIGINT,
    resulting_version BIGINT,
    status            VARCHAR(30) NOT NULL DEFAULT 'APPLIED',
    created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_sync_idemp_user_op UNIQUE (user_id, operation_id),
    CONSTRAINT fk_sync_idemp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;



-- =====================================================================================
-- 3. ORACLE DATABASE DDL (Copy and execute for Oracle 19c / 21c / 23ai)
-- =====================================================================================

-- 3.1 Users (Owner account)
CREATE TABLE users (
    id             NUMBER(19) GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    email          VARCHAR2(150) NOT NULL UNIQUE,
    password_hash  VARCHAR2(255) NOT NULL,
    full_name      VARCHAR2(100) NOT NULL,
    monthly_budget NUMBER(10,2) DEFAULT 0.00 NOT NULL CHECK (monthly_budget >= 0),
    created_at     TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL
);

-- 3.2 Expenses (Daily and monthly tracking)
CREATE TABLE expenses (
    id           NUMBER(19) GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    user_id      NUMBER(19) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    amount       NUMBER(10,2) NOT NULL CHECK (amount > 0),
    category     VARCHAR2(50) NOT NULL,
    payment_mode VARCHAR2(30) NOT NULL,
    note         VARCHAR2(255),
    spent_date   DATE NOT NULL,
    created_at   TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL
);
CREATE INDEX idx_expenses_user_date ON expenses(user_id, spent_date);
CREATE INDEX idx_expenses_user_cat  ON expenses(user_id, category, spent_date);

-- 3.3 Daily Activity Log ("What I Did Today")
CREATE TABLE daily_logs (
    id         NUMBER(19) GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    user_id    NUMBER(19) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    log_date   DATE NOT NULL,
    tag        VARCHAR2(40) NOT NULL,
    summary    CLOB NOT NULL,
    time_slot  VARCHAR2(20),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL
);
CREATE INDEX idx_daily_logs_user_date ON daily_logs(user_id, log_date);

-- 3.4 Daily Minimal Targets (Master definitions)
CREATE TABLE daily_targets (
    id           NUMBER(19) GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    user_id      NUMBER(19) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title        VARCHAR2(120) NOT NULL,
    category     VARCHAR2(40),
    frequency    VARCHAR2(20) DEFAULT 'DAILY' NOT NULL,
    days_of_week VARCHAR2(100) DEFAULT 'MON,TUE,WED,THU,FRI,SAT,SUN',
    target_date  DATE,
    is_active    NUMBER(1) DEFAULT 1 NOT NULL CHECK (is_active IN (0, 1)),
    sort_order   NUMBER(10) DEFAULT 0 NOT NULL,
    created_at   TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL
);
CREATE INDEX idx_daily_targets_active ON daily_targets(user_id, is_active);

-- 3.5 Target Completions (Daily check-offs)
CREATE TABLE target_completions (
    id             NUMBER(19) GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    target_id      NUMBER(19) NOT NULL REFERENCES daily_targets(id) ON DELETE CASCADE,
    user_id        NUMBER(19) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    completed_date DATE NOT NULL,
    is_completed   NUMBER(1) DEFAULT 1 NOT NULL CHECK (is_completed IN (0, 1)),
    updated_at     TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
    CONSTRAINT uq_target_day UNIQUE (target_id, completed_date)
);
CREATE INDEX idx_target_comp_user_date ON target_completions(user_id, completed_date);

-- 3.6 Weekly Learning Items (Books & technical studies)
CREATE TABLE weekly_learning_items (
    id              NUMBER(19) GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    user_id         NUMBER(19) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    week_start_date DATE NOT NULL,
    title           VARCHAR2(180) NOT NULL,
    item_type       VARCHAR2(20) NOT NULL,
    unit_label      VARCHAR2(30) NOT NULL,
    target_units    NUMBER(10) NOT NULL CHECK (target_units > 0),
    completed_units NUMBER(10) DEFAULT 0 NOT NULL CHECK (completed_units >= 0),
    status          VARCHAR2(20) DEFAULT 'IN_PROGRESS' NOT NULL,
    notes           CLOB,
    updated_at      TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL
);
CREATE INDEX idx_learning_user_week ON weekly_learning_items(user_id, week_start_date);

-- 3.7 Savings Goals & Transactions (Isolated from Expenses)
CREATE TABLE savings_goals (
    id            NUMBER(19) GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    user_id       NUMBER(19) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name          VARCHAR2(120) NOT NULL,
    target_amount NUMBER(12,2) NOT NULL CHECK (target_amount > 0),
    deadline      DATE,
    category      VARCHAR2(50) NOT NULL,
    description   VARCHAR2(255),
    status        VARCHAR2(20) DEFAULT 'ACTIVE' NOT NULL,
    created_at    TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
    updated_at    TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL
);
CREATE INDEX idx_savings_goals_user_status ON savings_goals(user_id, status);

CREATE TABLE savings_transactions (
    id               NUMBER(19) GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    goal_id          NUMBER(19) NOT NULL REFERENCES savings_goals(id) ON DELETE CASCADE,
    user_id          NUMBER(19) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type             VARCHAR2(20) NOT NULL,
    amount           NUMBER(12,2) NOT NULL CHECK (amount > 0),
    transaction_date DATE NOT NULL,
    payment_mode     VARCHAR2(30) NOT NULL,
    note             VARCHAR2(255),
    created_at       TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL
);
CREATE INDEX idx_savings_tx_goal_date ON savings_transactions(goal_id, transaction_date);
CREATE INDEX idx_savings_tx_user_date ON savings_transactions(user_id, transaction_date);

-- 3.8 Weekly Life Reviews
CREATE TABLE weekly_reviews (
    id                   NUMBER(19) GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    user_id              NUMBER(19) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    week_start_date      DATE NOT NULL,
    went_well            VARCHAR2(2000),
    lessons_learned      VARCHAR2(2000),
    challenges           VARCHAR2(2000),
    improvements         VARCHAR2(2000),
    next_week_priorities VARCHAR2(2000),
    personal_notes       VARCHAR2(2000),
    satisfaction_rating  NUMBER(10),
    created_at           TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
    updated_at           TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
    CONSTRAINT uq_weekly_review_user_week UNIQUE (user_id, week_start_date)
);
CREATE INDEX idx_weekly_reviews_user_week ON weekly_reviews(user_id, week_start_date);

-- 3.9 Unified Calendar Personal Events
CREATE TABLE calendar_events (
    id          NUMBER(19) GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    user_id     NUMBER(19) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title       VARCHAR2(140) NOT NULL,
    description VARCHAR2(500),
    start_date  DATE NOT NULL,
    start_time  VARCHAR2(10),
    end_date    DATE NOT NULL,
    end_time    VARCHAR2(10),
    category    VARCHAR2(40) DEFAULT 'PERSONAL' NOT NULL,
    completed   NUMBER(1) DEFAULT 0 NOT NULL CHECK (completed IN (0, 1)),
    created_at  TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
    updated_at  TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL
);
CREATE INDEX idx_calendar_events_user_dates ON calendar_events(user_id, start_date, end_date);

-- 3.10 Offline-First Synchronization Metadata (Oracle)
CREATE TABLE user_sync_state (
    user_id       NUMBER(19) PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    latest_seq    NUMBER(19) DEFAULT 0 NOT NULL,
    min_valid_seq NUMBER(19) DEFAULT 0 NOT NULL,
    updated_at    TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL
);

CREATE TABLE sync_change_log (
    id             NUMBER(19) GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    user_id        NUMBER(19) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    sync_seq       NUMBER(19) NOT NULL,
    module_name    VARCHAR2(40) NOT NULL,
    record_id      NUMBER(19) NOT NULL,
    operation_type VARCHAR2(20) NOT NULL,
    record_version NUMBER(19) DEFAULT 1 NOT NULL,
    modified_at    TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL
);
CREATE INDEX idx_sync_log_user_seq ON sync_change_log(user_id, sync_seq);

CREATE TABLE sync_idempotency (
    id                NUMBER(19) GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    user_id           NUMBER(19) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    client_id         VARCHAR2(80),
    operation_id      VARCHAR2(80) NOT NULL,
    module_name       VARCHAR2(40) NOT NULL,
    server_record_id  NUMBER(19),
    resulting_version NUMBER(19),
    status            VARCHAR2(30) DEFAULT 'APPLIED' NOT NULL,
    created_at        TIMESTAMP WITH TIME ZONE DEFAULT SYSTIMESTAMP NOT NULL,
    CONSTRAINT uq_sync_idemp_user_op UNIQUE (user_id, operation_id)
);
