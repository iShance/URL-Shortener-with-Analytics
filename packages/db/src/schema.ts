export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS links (
  id VARCHAR(10) PRIMARY KEY,
  original TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  expires_at DATETIME NULL,
  is_active BOOLEAN DEFAULT TRUE,
  password_hash VARCHAR(255) NULL
);

CREATE TABLE IF NOT EXISTS clicks (
  id INT AUTO_INCREMENT PRIMARY KEY,
  link_id VARCHAR(10) NOT NULL,
  country VARCHAR(50) NULL,
  city VARCHAR(100) NULL,
  device VARCHAR(50) NULL,
  browser VARCHAR(50) NULL,
  referrer TEXT NULL,
  clicked_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (link_id) REFERENCES links(id) ON DELETE CASCADE,
  INDEX idx_link_id (link_id),
  INDEX idx_clicked_at (clicked_at)
);
`;
