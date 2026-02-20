CREATE TABLE url_lists (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  type ENUM('whitelist', 'blacklist') NOT NULL,
  match_type ENUM('domain', 'exact') NOT NULL,
  value VARCHAR(500) NOT NULL,
  note TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY idx_url_lists_value_match (value, match_type),
  INDEX idx_url_lists_type (type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
