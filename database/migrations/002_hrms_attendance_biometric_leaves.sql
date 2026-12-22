CREATE TABLE IF NOT EXISTS hr_attendance_events (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  employee_id VARCHAR(50) NULL,
  work_date DATE NOT NULL,
  event_type ENUM('IN', 'OUT') NOT NULL,
  event_time DATETIME NOT NULL,
  source ENUM('MANUAL', 'BIOMETRIC', 'CORRECTION') NOT NULL DEFAULT 'MANUAL',
  device_id INT NULL,
  external_event_id VARCHAR(120) NULL,
  raw_event_id BIGINT NULL,
  verification_status VARCHAR(32) NOT NULL DEFAULT 'VERIFIED',
  ip_address VARCHAR(45) NULL,
  user_agent VARCHAR(255) NULL,
  created_by INT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_biometric_ext (device_id, external_event_id),
  INDEX idx_att_ev_user_date (user_id, work_date, event_time),
  INDEX idx_att_ev_source (source, work_date),
  INDEX idx_att_ev_time (event_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_biometric_devices (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  model VARCHAR(80) NOT NULL DEFAULT 'DS-K1T343EFWX',
  serial_number VARCHAR(100) NULL,
  ip_address VARCHAR(64) NOT NULL,
  port INT NOT NULL DEFAULT 80,
  protocol ENUM('http', 'https') NOT NULL DEFAULT 'http',
  username VARCHAR(80) NOT NULL DEFAULT 'admin',
  password_encrypted TEXT NULL,
  location VARCHAR(120) NULL,
  sync_interval_sec INT NOT NULL DEFAULT 60,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  connection_status VARCHAR(32) NOT NULL DEFAULT 'UNKNOWN',
  last_sync_at DATETIME NULL,
  last_event_at DATETIME NULL,
  last_error TEXT NULL,
  created_by INT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_bio_dev_ip (ip_address, port),
  INDEX idx_bio_dev_active (is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_biometric_employee_mappings (
  id INT AUTO_INCREMENT PRIMARY KEY,
  device_id INT NOT NULL,
  device_user_id VARCHAR(64) NOT NULL,
  user_id INT NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  mapped_by INT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_bio_dev_user (device_id, device_user_id),
  INDEX idx_bio_map_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_biometric_raw_events (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  device_id INT NOT NULL,
  external_event_id VARCHAR(120) NOT NULL,
  device_user_id VARCHAR(64) NOT NULL,
  event_time DATETIME NOT NULL,
  direction_raw VARCHAR(32) NULL,
  verify_mode VARCHAR(32) NULL,
  payload_json JSON NULL,
  processing_status ENUM('PENDING', 'PROCESSED', 'DUPLICATE', 'UNMAPPED', 'FAILED') NOT NULL DEFAULT 'PENDING',
  error_message VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  processed_at DATETIME NULL,
  UNIQUE KEY uniq_bio_raw_ext (device_id, external_event_id),
  INDEX idx_bio_raw_status (processing_status, created_at),
  INDEX idx_bio_raw_time (device_id, event_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_biometric_sync_logs (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  device_id INT NOT NULL,
  status VARCHAR(32) NOT NULL,
  events_fetched INT NOT NULL DEFAULT 0,
  events_processed INT NOT NULL DEFAULT 0,
  events_duplicate INT NOT NULL DEFAULT 0,
  events_unmapped INT NOT NULL DEFAULT 0,
  error_message TEXT NULL,
  started_at DATETIME NOT NULL,
  finished_at DATETIME NULL,
  INDEX idx_bio_sync_dev (device_id, started_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_shift_metadata (
  shift_id INT NOT NULL PRIMARY KEY,
  shift_code VARCHAR(32) NULL,
  break_duration_minutes INT NOT NULL DEFAULT 60,
  late_threshold_minutes INT NOT NULL DEFAULT 10,
  early_departure_threshold_minutes INT NOT NULL DEFAULT 15,
  working_hours_minutes INT NOT NULL DEFAULT 465,
  weekly_offs_json JSON NULL,
  is_overnight TINYINT(1) NOT NULL DEFAULT 0,
  updated_at DATETIME NULL ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_team_shift_assignments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  team_id INT NOT NULL,
  shift_id INT NOT NULL,
  effective_date DATE NOT NULL,
  assigned_by INT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uniq_team_shift_eff (team_id, effective_date),
  INDEX idx_tsa_shift (shift_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_attendance_correction_requests (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  work_date DATE NOT NULL,
  attendance_day_id INT NULL,
  correction_type VARCHAR(48) NOT NULL,
  requested_punch_in DATETIME NULL,
  requested_punch_out DATETIME NULL,
  reason TEXT NOT NULL,
  status ENUM('Pending', 'Approved', 'Rejected') NOT NULL DEFAULT 'Pending',
  requested_by INT NOT NULL,
  reviewed_by INT NULL,
  reviewed_at DATETIME NULL,
  review_notes TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NULL ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_corr_user_date (user_id, work_date),
  INDEX idx_corr_status (status, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS hr_leave_policies (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  joining_min_working_days INT NOT NULL DEFAULT 10,
  policy_effective_from DATE NOT NULL DEFAULT '2026-06-01',
  monthly_accrual_days DECIMAL(4,2) NOT NULL DEFAULT 1.00,
  allow_half_day TINYINT(1) NOT NULL DEFAULT 0,
  holiday_country_code VARCHAR(2) NOT NULL DEFAULT 'US',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NULL ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO hr_leave_policies (id, name, joining_min_working_days, policy_effective_from, monthly_accrual_days, allow_half_day, holiday_country_code, is_active)
VALUES (1, 'Default Paid Leave Policy', 10, '2026-06-01', 1.00, 0, 'US', 1);

INSERT IGNORE INTO hr_shift_metadata (shift_id, shift_code, break_duration_minutes, late_threshold_minutes, early_departure_threshold_minutes, working_hours_minutes, weekly_offs_json, is_overnight)
SELECT id, UPPER(REPLACE(LEFT(name, 16), ' ', '_')), 60, grace_minutes, 15, 465, JSON_ARRAY(0, 6), CASE WHEN end_time <= start_time THEN 1 ELSE 0 END
FROM hr_shifts;
