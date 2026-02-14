-- Migration: Create scan_results table
-- Created: 2026-02-14
DROP TABLE IF EXISTS scan_results;

CREATE TABLE scan_results (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  serial VARCHAR(255) NOT NULL UNIQUE,
  email VARCHAR(255) NOT NULL,
  url TEXT NOT NULL,
  status ENUM('pending', 'completed', 'failed') NOT NULL DEFAULT 'pending',
  checks JSON NOT NULL,
  result JSON NULL,
  completed_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  INDEX idx_serial (serial),
  INDEX idx_email (email),
  INDEX idx_status (status),
  INDEX idx_deleted_at (deleted_at)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;