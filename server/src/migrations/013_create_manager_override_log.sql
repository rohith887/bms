-- Manager Override Log Table
-- Tracks when Managers temporarily perform operator workflows

CREATE TABLE IF NOT EXISTS manager_override_log (
  id INT AUTO_INCREMENT PRIMARY KEY,
  manager_user_id INT NOT NULL,
  target_role VARCHAR(50) NOT NULL,
  bin_id INT DEFAULT NULL,
  reason VARCHAR(500) DEFAULT NULL,
  started_at DATETIME NOT NULL,
  ended_at DATETIME DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_override_manager (manager_user_id),
  INDEX idx_override_active (manager_user_id, ended_at),
  INDEX idx_override_target_role (target_role),
  CONSTRAINT fk_override_manager FOREIGN KEY (manager_user_id)
    REFERENCES user_master(User_ID) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
