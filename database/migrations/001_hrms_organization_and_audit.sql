-- Migration: 001_hrms_organization_and_audit
-- Non-destructive, backward-compatible HRMS organization & audit tables.
-- Preserves all existing legacy tables (users, teams, team_members, user_personal_details, user_documents).

CREATE TABLE IF NOT EXISTS hr_departments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  head_user_id INT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_by INT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_hr_dept_name (name),
  INDEX idx_hr_dept_head (head_user_id),
  INDEX idx_hr_dept_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_designations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  department_id INT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_by INT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_hr_desig_name (name),
  INDEX idx_hr_desig_dept (department_id),
  INDEX idx_hr_desig_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_job_functions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  code VARCHAR(40) NOT NULL,
  description VARCHAR(255) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_hr_jf_name (name),
  UNIQUE KEY uniq_hr_jf_code (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_team_metadata (
  team_id INT NOT NULL PRIMARY KEY,
  department_id INT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  updated_by INT NULL,
  updated_at DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_hr_tm_dept (department_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_employee_extensions (
  user_id INT NOT NULL PRIMARY KEY,
  employment_type VARCHAR(40) NOT NULL DEFAULT 'Full-Time',
  work_location VARCHAR(120) NULL,
  gender VARCHAR(24) NULL,
  alternate_contact VARCHAR(40) NULL,
  job_function_id INT NULL,
  updated_by INT NULL,
  updated_at DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_hr_ext_jf (job_function_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_employee_audit_logs (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  actor_user_id INT NOT NULL,
  target_user_id INT NOT NULL,
  action VARCHAR(64) NOT NULL,
  previous_values JSON NULL,
  new_values JSON NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_hr_audit_target (target_user_id, created_at),
  INDEX idx_hr_audit_actor (actor_user_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Non-destructive seed from existing users table
INSERT IGNORE INTO hr_departments (name, is_active)
SELECT DISTINCT TRIM(department), 1
FROM users
WHERE department IS NOT NULL AND TRIM(department) <> '';

INSERT IGNORE INTO hr_designations (name, is_active)
SELECT DISTINCT TRIM(job_title), 1
FROM users
WHERE job_title IS NOT NULL AND TRIM(job_title) <> '';

INSERT IGNORE INTO hr_job_functions (name, code, description) VALUES
  ('Operations', 'OPS', 'Lead generation & operations delivery'),
  ('Quality Assurance', 'QA', 'Call auditing, verification & compliance'),
  ('Email Marketing', 'EML', 'Email campaigns & form fulfillment'),
  ('Sales & Business Development', 'SALES', 'Prospecting, account management & revenue'),
  ('Database Management (DBMS)', 'DBMS', 'Data research, CDQA & enrichment'),
  ('Human Resources', 'HR', 'People operations, attendance & payroll'),
  ('Engineering & IT', 'TECH', 'Software development & IT infrastructure'),
  ('Executive Management', 'MGMT', 'Leadership & strategic oversight');

INSERT IGNORE INTO hr_team_metadata (team_id, is_active)
SELECT id, 1 FROM teams;
