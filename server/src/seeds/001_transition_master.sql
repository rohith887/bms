-- PBLMS Seed: transition_master
-- Defines all valid workflow state transitions.
-- Each transition specifies From_Status → To_Status, Permitted_Role, Operation_Type,
-- whether it Requires_Lock, and a Description.

INSERT INTO transition_master (From_Status, To_Status, Permitted_Role, Operation_Type, Requires_Lock, Description) VALUES

-- Loading cycle
('Awaiting_Loading', 'Loading_In_Progress', 'Loader',       'START_LOADING',      1, 'Loader starts loading'),
('Loading_In_Progress', 'Awaiting_Unloading', 'Loader',     'COMPLETE_LOADING',   1, 'Loader completes loading'),

-- Unloading cycle
('Awaiting_Unloading', 'Unloading_In_Progress', 'Unloader', 'START_UNLOADING',    1, 'Unloader starts unloading'),
('Unloading_In_Progress', 'Awaiting_Cleaning', 'Unloader',  'COMPLETE_UNLOADING', 1, 'Unloader completes unloading'),

-- Cleaning cycle (normal)
('Awaiting_Cleaning', 'Cleaning_In_Progress', 'Cleaner',    'START_CLEANING',      1, 'Cleaner starts cleaning'),
('Cleaning_In_Progress', 'Awaiting_QA', 'Cleaner',         'COMPLETE_CLEANING',   1, 'Cleaner completes cleaning'),

-- Cleaning cycle (reinspection)
('Reinspection_Cleaning', 'Cleaning_In_Progress', 'Cleaner','START_CLEANING',       1, 'Cleaner starts reinspection cleaning'),
('Cleaning_In_Progress', 'Awaiting_Reinspection', 'Cleaner','COMPLETE_CLEANING',    1, 'Cleaner completes reinspection cleaning'),

-- QA cycle (normal and reinspection)
('Awaiting_QA', 'QA_In_Progress', 'QA_Inspector',          'START_QA',             1, 'QA Inspector starts inspection'),
('Awaiting_Reinspection', 'QA_In_Progress', 'QA_Inspector','START_QA',             1, 'QA Inspector starts re-inspection'),

-- QA result transitions
('QA_In_Progress', 'QA_Passed', 'QA_Inspector',            'COMPLETE_QA_PASS',     1, 'QA Inspector marks PASS'),
('QA_In_Progress', 'QA_Failed', 'QA_Inspector',            'COMPLETE_QA_FAIL',     1, 'QA Inspector marks FAIL'),

-- Post-QA transitions
('QA_Passed', 'Awaiting_Loading', 'System',                'CYCLE_RESET',          0, 'Auto: bin returns to loading pool'),
('QA_Failed', 'Reinspection_Cleaning', 'System',           'REINSPECTION_TRIGGER', 0, 'Auto: bin sent for re-cleaning'),

-- Administrator transitions
('Awaiting_Loading', 'Retired', 'Administrator',           'RETIRE_BIN',           0, 'Administrator retires bin')
ON DUPLICATE KEY UPDATE Transition_ID = Transition_ID;
