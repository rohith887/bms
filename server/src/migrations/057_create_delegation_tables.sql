-- Phase 3: Operator Role Delegation Tables
-- Creates operator_delegation (active assignments) and delegation_history (audit trail)

CREATE TABLE IF NOT EXISTS operator_delegation (
    Id INT AUTO_INCREMENT PRIMARY KEY,
    Manager_User_Id CHAR(36) NOT NULL,
    Operator_User_Id CHAR(36) NOT NULL,
    Actual_Role VARCHAR(50) NOT NULL,
    Delegated_Role VARCHAR(50) NOT NULL,
    Status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    Delegation_Source VARCHAR(20) NOT NULL DEFAULT 'MANUAL',
    Reason VARCHAR(500) NULL,
    Starts_At DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    Expires_At DATETIME NOT NULL,
    Created_At DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    Updated_At DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_delegation_status (Status),
    INDEX idx_delegation_operator (Operator_User_Id),
    INDEX idx_delegation_expires (Expires_At),
    INDEX idx_delegation_manager (Manager_User_Id)
);

CREATE TABLE IF NOT EXISTS delegation_history (
    Id INT AUTO_INCREMENT PRIMARY KEY,
    Delegation_Id INT NOT NULL,
    Manager_User_Id CHAR(36) NOT NULL,
    Operator_User_Id CHAR(36) NOT NULL,
    Actual_Role VARCHAR(50) NOT NULL,
    Delegated_Role VARCHAR(50) NOT NULL,
    Status VARCHAR(20) NOT NULL,
    Delegation_Source VARCHAR(20) NOT NULL,
    Reason VARCHAR(500) NULL,
    Starts_At DATETIME NOT NULL,
    Expires_At DATETIME NOT NULL,
    Completed_At DATETIME NULL,
    Created_At DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_hist_operator (Operator_User_Id),
    INDEX idx_hist_delegation (Delegation_Id)
);
