-- Account deletion: rows owned by a user (or by a circle being deleted) must
-- go with it. Several foreign keys were created without ON DELETE, which made
-- DELETE FROM users fail. Recreate them as ON DELETE CASCADE, whatever their
-- current (auto-generated) constraint names are. Tables that don't exist on a
-- given database are skipped.
DO $$
DECLARE
    fk RECORD;
    target RECORD;
BEGIN
    FOR target IN
        SELECT * FROM (VALUES
            ('circle_activities',  'user_id',   'users'),
            ('circle_reflections', 'user_id',   'users'),
            ('user_goals',         'user_id',   'users'),
            ('garden_state',       'user_id',   'users'),
            ('active_pulses',      'user_id',   'users'),
            ('circle_activities',  'circle_id', 'circles'),
            ('circle_goals',       'circle_id', 'circles'),
            ('circle_badges',      'circle_id', 'circles'),
            ('circle_reflections', 'circle_id', 'circles')
        ) AS t(tbl, col, ref)
    LOOP
        IF to_regclass('public.' || target.tbl) IS NULL THEN
            CONTINUE;
        END IF;
        FOR fk IN
            SELECT c.conname
            FROM pg_constraint c
            JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
            WHERE c.contype = 'f'
              AND c.conrelid = ('public.' || target.tbl)::regclass
              AND c.confrelid = ('public.' || target.ref)::regclass
              AND a.attname = target.col
              AND c.confdeltype <> 'c'
        LOOP
            EXECUTE format('ALTER TABLE %I DROP CONSTRAINT %I', target.tbl, fk.conname);
            EXECUTE format('ALTER TABLE %I ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES %I(id) ON DELETE CASCADE',
                           target.tbl, fk.conname, target.col, target.ref);
        END LOOP;
    END LOOP;
END $$;
