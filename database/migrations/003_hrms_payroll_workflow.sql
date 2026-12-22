CREATE TABLE IF NOT EXISTS hr_payroll_runs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  year INT NOT NULL,
  month INT NOT NULL,
  status ENUM('DRAFT', 'CALCULATED', 'UNDER_REVIEW', 'APPROVED', 'FINALIZED', 'PAID', 'REOPENED') NOT NULL DEFAULT 'DRAFT',
  total_employees INT NOT NULL DEFAULT 0,
  total_gross DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  total_deductions DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  total_net DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  total_pf DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  total_tds DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  total_bonus DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  total_incentives DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  total_loan_emi DECIMAL(14,2) NOT NULL DEFAULT 0.00,
  created_by INT NULL,
  submitted_by INT NULL,
  submitted_at DATETIME NULL,
  approved_by INT NULL,
  approved_at DATETIME NULL,
  finalized_by INT NULL,
  finalized_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_payroll_run_ym (year, month),
  INDEX idx_payroll_run_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_payroll_run_items (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  run_id INT NOT NULL,
  user_id INT NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'CALCULATED',
  gross_salary DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  total_deductions DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  net_salary DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  exceptions_json JSON NULL,
  calculation_json JSON NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_run_item_user (run_id, user_id),
  INDEX idx_run_item_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_payroll_audit_logs (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  run_id INT NULL,
  year INT NOT NULL,
  month INT NOT NULL,
  user_id INT NULL,
  actor_user_id INT NOT NULL,
  action VARCHAR(64) NOT NULL,
  reason TEXT NULL,
  details_json JSON NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_pay_audit_ym (year, month, created_at),
  INDEX idx_pay_audit_run (run_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_loan_metadata (
  loan_id INT NOT NULL PRIMARY KEY,
  status ENUM('Pending', 'Approved', 'Rejected', 'Settled') NOT NULL DEFAULT 'Approved',
  total_installments INT NULL,
  purpose VARCHAR(255) NULL,
  approved_by INT NULL,
  approved_at DATETIME NULL,
  settled_at DATETIME NULL,
  updated_at DATETIME NULL ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
