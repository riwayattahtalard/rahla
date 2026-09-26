-- Group recitation attempts by practice session, so admin stats count sessions
-- exactly instead of guessing from timestamps. Older rows keep NULL.
ALTER TABLE learn_attempts ADD COLUMN IF NOT EXISTS session_id UUID;
CREATE INDEX IF NOT EXISTS idx_learn_attempts_session ON learn_attempts(session_id);

-- Attempts submitted without word details were stored as JSON null.
UPDATE learn_attempts SET word_results = '[]'::jsonb WHERE jsonb_typeof(word_results) IS DISTINCT FROM 'array';
