-- Migration: Create scan_result_emails table
-- Created: 2026-02-14

DROP TABLE IF EXISTS scan_result_emails;

CREATE TABLE scan_result_emails (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  scan_results_id INT UNSIGNED NOT NULL,
  email VARCHAR(255) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  INDEX idx_scan_results_id (scan_results_id),
  INDEX idx_email (email),

  CONSTRAINT fk_scan_result_emails_scan_results
    FOREIGN KEY (scan_results_id)
    REFERENCES scan_results(id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
