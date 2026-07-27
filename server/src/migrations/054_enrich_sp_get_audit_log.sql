-- Migration 054: Enrich sp_get_audit_log with lifecycle context
-- ─────────────────────────────────────────────────────────────────────────────
-- Adds Material_Name, Batch_Number, Bay_Name, Tank_Name, Loading_ID to every
-- audit row for bin lifecycle actions, without touching the audit_log schema.
--
-- Join strategy (from investigation evidence):
--
--   Target_Entity = 'Loading_Record'   → loading_record.Loading_ID  = a.Target_ID
--   Target_Entity = 'Unloading_Record' → unloading_record.Unloading_ID = a.Target_ID
--                                         → loading_record.Loading_ID = ur.Loading_ID
--   Target_Entity = 'cleaning_record'  → cleaning_record.Cleaning_ID = a.Target_ID
--                                         → loading_record.Loading_ID = cr.Loading_ID
--   Target_Entity = 'QA_Record'        → qa_record.QA_ID = a.Target_ID
--                                         → cleaning_record.Cleaning_ID = qr.Cleaning_ID
--                                         → loading_record.Loading_ID = cr.Loading_ID
--   Target_Entity = 'bin_master'       → timestamp correlation:
--                                         nearest loading_record with Loading_Start_At
--                                         <= a.Event_Timestamp for same Bin_ID
--
-- All joins are LEFT JOIN → orphaned audit rows still appear with NULL fields.
-- Target_Entity comparison is case-insensitive (LOWER()) to handle mixed casing.
-- ─────────────────────────────────────────────────────────────────────────────

DROP PROCEDURE IF EXISTS sp_get_audit_log;

CREATE PROCEDURE sp_get_audit_log(
    IN  p_actor_id      INT,
    IN  p_action_type   VARCHAR(100),
    IN  p_target_entity VARCHAR(200),
    IN  p_target_id     INT,
    IN  p_from_date     DATETIME,
    IN  p_to_date       DATETIME,
    IN  p_page          INT,
    IN  p_page_size     INT,
    OUT p_success       TINYINT(1),
    OUT p_error_code    VARCHAR(100),
    OUT p_error_message VARCHAR(500)
)
sp_audit_log: BEGIN
    DECLARE v_offset    INT;
    DECLARE v_page      INT DEFAULT 1;
    DECLARE v_page_size INT DEFAULT 25;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        GET DIAGNOSTICS CONDITION 1 @err_msg = MESSAGE_TEXT;
        SET p_success       = 0;
        SET p_error_code    = 'DB_ERROR';
        SET p_error_message = COALESCE(@err_msg, 'Unknown database error');
    END;

    SET p_success       = 0;
    SET p_error_code    = NULL;
    SET p_error_message = NULL;

    IF p_page IS NOT NULL AND p_page >= 1 THEN
        SET v_page = p_page;
    END IF;
    IF p_page_size IS NOT NULL AND p_page_size IN (25, 50, 100) THEN
        SET v_page_size = p_page_size;
    END IF;
    SET v_offset = (v_page - 1) * v_page_size;

    -- ── Result set 0: enriched audit rows ────────────────────────────────────
    SELECT
        a.Audit_ID,
        a.Event_Timestamp   AS Timestamp,
        a.Action_Type,
        a.Target_Entity,
        a.Target_ID,
        a.Old_Value,
        a.New_Value,
        a.IP_Address,
        a.User_Agent,
        a.Actor_User_ID,
        u.Full_Name         AS Actor_Full_Name,

        -- ── Lifecycle context ──────────────────────────────────────────────
        -- Resolved loading record (NULL when record is orphaned or non-bin action)
        COALESCE(
            lr_direct.Loading_ID,   -- Loading_Record rows
            lr_unload.Loading_ID,   -- Unloading_Record rows (via ur.Loading_ID)
            lr_clean.Loading_ID,    -- cleaning_record rows (via cr.Loading_ID)
            lr_qa.Loading_ID,       -- QA_Record rows     (via qr→cr→lr chain)
            lr_bin.Loading_ID       -- bin_master rows    (timestamp correlation)
        ) AS Loading_ID,

        COALESCE(
            m_direct.Material_Name,
            m_unload.Material_Name,
            m_clean.Material_Name,
            m_qa.Material_Name,
            m_bin.Material_Name
        ) AS Material_Name,

        COALESCE(
            lr_direct.Batch_Number,
            lr_unload.Batch_Number,
            lr_clean.Batch_Number,
            lr_qa.Batch_Number,
            lr_bin.Batch_Number
        ) AS Batch_Number,

        COALESCE(
            bay_direct.Bay_Name,
            bay_unload.Bay_Name,
            bay_clean.Bay_Name,
            bay_qa.Bay_Name,
            bay_bin.Bay_Name
        ) AS Bay_Name,

        COALESCE(
            tank_direct.Tank_Name,
            tank_unload.Tank_Name,
            tank_clean.Tank_Name,
            tank_qa.Tank_Name,
            tank_bin.Tank_Name
        ) AS Tank_Name

    FROM audit_log a

    -- Actor name
    LEFT JOIN user_master u
        ON u.User_ID = a.Actor_User_ID

    -- ── Path 1: Target_Entity = 'loading_record' / 'Loading_Record'
    --           Target_ID = Loading_ID (direct FK)
    LEFT JOIN loading_record lr_direct
        ON LOWER(a.Target_Entity) = 'loading_record'
       AND lr_direct.Loading_ID = a.Target_ID
    LEFT JOIN material_master m_direct
        ON m_direct.Material_ID = lr_direct.Material_ID
    LEFT JOIN bay_master bay_direct
        ON bay_direct.Bay_ID = lr_direct.Bay_ID
    LEFT JOIN tank_master tank_direct
        ON tank_direct.Tank_ID = lr_direct.Tank_ID

    -- ── Path 2: Target_Entity = 'unloading_record' / 'Unloading_Record'
    --           Target_ID = Unloading_ID → unloading_record.Loading_ID → loading_record
    LEFT JOIN unloading_record ur
        ON LOWER(a.Target_Entity) = 'unloading_record'
       AND ur.Unloading_ID = a.Target_ID
    LEFT JOIN loading_record lr_unload
        ON lr_unload.Loading_ID = ur.Loading_ID
    LEFT JOIN material_master m_unload
        ON m_unload.Material_ID = lr_unload.Material_ID
    LEFT JOIN bay_master bay_unload
        ON bay_unload.Bay_ID = lr_unload.Bay_ID
    LEFT JOIN tank_master tank_unload
        ON tank_unload.Tank_ID = lr_unload.Tank_ID

    -- ── Path 3: Target_Entity = 'cleaning_record' / 'Cleaning_Record'
    --           Target_ID = Cleaning_ID → cleaning_record.Loading_ID → loading_record
    LEFT JOIN cleaning_record cr
        ON LOWER(a.Target_Entity) = 'cleaning_record'
       AND cr.Cleaning_ID = a.Target_ID
    LEFT JOIN loading_record lr_clean
        ON lr_clean.Loading_ID = cr.Loading_ID
    LEFT JOIN material_master m_clean
        ON m_clean.Material_ID = lr_clean.Material_ID
    LEFT JOIN bay_master bay_clean
        ON bay_clean.Bay_ID = lr_clean.Bay_ID
    LEFT JOIN tank_master tank_clean
        ON tank_clean.Tank_ID = lr_clean.Tank_ID

    -- ── Path 4: Target_Entity = 'QA_Record' / 'qa_record'
    --           Target_ID = QA_ID → qa_record.Cleaning_ID → cleaning_record.Loading_ID → loading_record
    LEFT JOIN qa_record qr
        ON LOWER(a.Target_Entity) = 'qa_record'
       AND qr.QA_ID = a.Target_ID
    LEFT JOIN cleaning_record cr_qa
        ON cr_qa.Cleaning_ID = qr.Cleaning_ID
    LEFT JOIN loading_record lr_qa
        ON lr_qa.Loading_ID = cr_qa.Loading_ID
    LEFT JOIN material_master m_qa
        ON m_qa.Material_ID = lr_qa.Material_ID
    LEFT JOIN bay_master bay_qa
        ON bay_qa.Bay_ID = lr_qa.Bay_ID
    LEFT JOIN tank_master tank_qa
        ON tank_qa.Tank_ID = lr_qa.Tank_ID

    -- ── Path 5: Target_Entity = 'bin_master' / 'Bin_Master'
    --           Target_ID = Bin_ID → timestamp-correlated loading_record
    --           (nearest loading whose Loading_Start_At <= audit Event_Timestamp)
    LEFT JOIN loading_record lr_bin
        ON LOWER(a.Target_Entity) = 'bin_master'
       AND lr_bin.Bin_ID = a.Target_ID
       AND lr_bin.Loading_Start_At = (
           SELECT MAX(lr_ts.Loading_Start_At)
           FROM   loading_record lr_ts
           WHERE  lr_ts.Bin_ID = a.Target_ID
             AND  lr_ts.Loading_Start_At <= a.Event_Timestamp
       )
    LEFT JOIN material_master m_bin
        ON m_bin.Material_ID = lr_bin.Material_ID
    LEFT JOIN bay_master bay_bin
        ON bay_bin.Bay_ID = lr_bin.Bay_ID
    LEFT JOIN tank_master tank_bin
        ON tank_bin.Tank_ID = lr_bin.Tank_ID

    WHERE (p_actor_id     IS NULL OR a.Actor_User_ID = p_actor_id)
      AND (p_action_type  IS NULL OR a.Action_Type    = p_action_type)
      AND (p_target_entity IS NULL OR a.Target_Entity LIKE CONCAT('%', p_target_entity, '%'))
      AND (p_target_id    IS NULL OR a.Target_ID      = p_target_id)
      AND (p_from_date    IS NULL OR a.Event_Timestamp >= p_from_date)
      AND (p_to_date      IS NULL OR a.Event_Timestamp <= p_to_date)

    ORDER BY a.Event_Timestamp DESC
    LIMIT v_page_size OFFSET v_offset;

    -- ── Result set 1: total count (unchanged) ────────────────────────────────
    SELECT COUNT(*) AS cnt
    FROM audit_log a
    WHERE (p_actor_id     IS NULL OR a.Actor_User_ID = p_actor_id)
      AND (p_action_type  IS NULL OR a.Action_Type    = p_action_type)
      AND (p_target_entity IS NULL OR a.Target_Entity LIKE CONCAT('%', p_target_entity, '%'))
      AND (p_target_id    IS NULL OR a.Target_ID      = p_target_id)
      AND (p_from_date    IS NULL OR a.Event_Timestamp >= p_from_date)
      AND (p_to_date      IS NULL OR a.Event_Timestamp <= p_to_date);

    SET p_success = 1;
END;
