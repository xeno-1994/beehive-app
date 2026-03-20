-- ═══════════════════════════════════════════════════════════════
-- BEEHive BBBEE Compliance Platform
-- Database Schema (PostgreSQL / SQLite compatible)
-- ═══════════════════════════════════════════════════════════════
-- Run: psql -U youruser -d beehive -f schema.sql
-- Or:  sqlite3 beehive.db < schema.sql
-- ═══════════════════════════════════════════════════════════════

-- Companies
CREATE TABLE IF NOT EXISTS companies (
  id              SERIAL PRIMARY KEY,
  name            VARCHAR(255) NOT NULL,
  registration_no VARCHAR(50),
  turnover        DECIMAL(15,2),
  fy_end          DATE,
  industry        VARCHAR(100),
  seta            VARCHAR(100),
  verifier        VARCHAR(100) DEFAULT 'BEEVER',
  audit_date      DATE,
  current_level   INTEGER DEFAULT 8,
  total_score     DECIMAL(5,1) DEFAULT 0,
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Users
CREATE TABLE IF NOT EXISTS users (
  id           SERIAL PRIMARY KEY,
  company_id   INTEGER REFERENCES companies(id),
  name         VARCHAR(100) NOT NULL,
  email        VARCHAR(150) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role         VARCHAR(20) DEFAULT 'user',
  department   VARCHAR(50),
  active       BOOLEAN DEFAULT TRUE,
  created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Scorecard elements
CREATE TABLE IF NOT EXISTS scorecard_elements (
  id           SERIAL PRIMARY KEY,
  company_id   INTEGER REFERENCES companies(id),
  element      VARCHAR(30) NOT NULL,  -- ownership|management|skills|esd|sed
  score        DECIMAL(5,2) DEFAULT 0,
  max_score    DECIMAL(5,2) NOT NULL,
  period_start DATE,
  period_end   DATE,
  notes        TEXT,
  updated_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_by   INTEGER REFERENCES users(id),
  UNIQUE(company_id, element, period_end)
);

-- Documents
CREATE TABLE IF NOT EXISTS documents (
  id            SERIAL PRIMARY KEY,
  company_id    INTEGER REFERENCES companies(id),
  element       VARCHAR(30) NOT NULL,
  doc_type      VARCHAR(80) NOT NULL,
  name          VARCHAR(255) NOT NULL,
  filename      VARCHAR(255),
  file_path     VARCHAR(500),
  file_size_kb  INTEGER,
  mime_type     VARCHAR(50),
  status        VARCHAR(20) DEFAULT 'uploaded', -- uploaded|missing|expired
  expiry_date   DATE,
  uploaded_by   INTEGER REFERENCES users(id),
  uploaded_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  notes         TEXT
);

-- Audit tasks / checklist
CREATE TABLE IF NOT EXISTS tasks (
  id           SERIAL PRIMARY KEY,
  company_id   INTEGER REFERENCES companies(id),
  element      VARCHAR(30),
  department   VARCHAR(50),
  name         VARCHAR(255) NOT NULL,
  description  TEXT,
  status       VARCHAR(20) DEFAULT 'pending',  -- pending|complete|overdue|na
  priority     VARCHAR(10) DEFAULT 'medium',   -- high|medium|low
  due_date     DATE,
  assigned_to  INTEGER REFERENCES users(id),
  completed_at TIMESTAMP,
  completed_by INTEGER REFERENCES users(id),
  created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Suppliers
CREATE TABLE IF NOT EXISTS suppliers (
  id              SERIAL PRIMARY KEY,
  company_id      INTEGER REFERENCES companies(id),
  name            VARCHAR(255) NOT NULL,
  registration_no VARCHAR(50),
  contact_email   VARCHAR(150),
  contact_name    VARCHAR(100),
  bee_level       INTEGER,
  entity_type     VARCHAR(20),  -- EME|QSE|Generic
  annual_spend    DECIMAL(15,2),
  cert_expiry     DATE,
  cert_filename   VARCHAR(255),
  status          VARCHAR(20) DEFAULT 'pending',  -- valid|expiring|missing|expired
  created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Notifications
CREATE TABLE IF NOT EXISTS notifications (
  id           SERIAL PRIMARY KEY,
  company_id   INTEGER REFERENCES companies(id),
  user_id      INTEGER REFERENCES users(id),
  title        VARCHAR(255) NOT NULL,
  body         TEXT,
  type         VARCHAR(20) DEFAULT 'info',   -- info|warn|danger|success
  read         BOOLEAN DEFAULT FALSE,
  sent_email   BOOLEAN DEFAULT FALSE,
  created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Email log
CREATE TABLE IF NOT EXISTS email_log (
  id           SERIAL PRIMARY KEY,
  company_id   INTEGER REFERENCES companies(id),
  sent_by      INTEGER REFERENCES users(id),
  recipient    VARCHAR(255) NOT NULL,
  subject      VARCHAR(255),
  template     VARCHAR(100),
  status       VARCHAR(20) DEFAULT 'sent',   -- sent|failed|pending
  sent_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  error        TEXT
);

-- Activity audit log
CREATE TABLE IF NOT EXISTS audit_log (
  id           SERIAL PRIMARY KEY,
  company_id   INTEGER REFERENCES companies(id),
  user_id      INTEGER REFERENCES users(id),
  action       VARCHAR(100) NOT NULL,   -- upload|delete|complete_task|send_email|update_score
  entity_type  VARCHAR(50),             -- document|task|supplier|scorecard
  entity_id    INTEGER,
  details      TEXT,
  ip_address   VARCHAR(45),
  created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ─── Indexes ─────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_documents_company    ON documents(company_id);
CREATE INDEX IF NOT EXISTS idx_documents_element    ON documents(element);
CREATE INDEX IF NOT EXISTS idx_documents_status     ON documents(status);
CREATE INDEX IF NOT EXISTS idx_tasks_company        ON tasks(company_id);
CREATE INDEX IF NOT EXISTS idx_tasks_department     ON tasks(department);
CREATE INDEX IF NOT EXISTS idx_tasks_status         ON tasks(status);
CREATE INDEX IF NOT EXISTS idx_suppliers_company    ON suppliers(company_id);
CREATE INDEX IF NOT EXISTS idx_suppliers_status     ON suppliers(status);
CREATE INDEX IF NOT EXISTS idx_notifications_user   ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_read   ON notifications(read);
CREATE INDEX IF NOT EXISTS idx_audit_log_company    ON audit_log(company_id);

-- ─── Sample Seed Data ─────────────────────────────────────────
INSERT INTO companies (name, registration_no, turnover, fy_end, industry, seta, verifier, audit_date, current_level, total_score)
VALUES ('ACME SA (Pty) Ltd', '2014/045678/07', 85000000, '2025-02-28', 'ICT Services', 'MICT SETA', 'BEEVER', '2026-05-01', 3, 76.5)
ON CONFLICT DO NOTHING;
