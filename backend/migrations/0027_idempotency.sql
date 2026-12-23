-- Requests the app may send twice: its outbox replays what was done offline
-- and can't know whether an attempt reached us before the network dropped.
-- Each carries an Idempotency-Key; the first answer is kept and replayed, so
-- an action never counts twice (XP, streaks, khatm days…). Kept 14 days.
CREATE TABLE IF NOT EXISTS idempotency_keys (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    key VARCHAR(80) NOT NULL,
    path TEXT NOT NULL DEFAULT '',
    status INTEGER NOT NULL DEFAULT 0, -- 0 while the first attempt runs
    body BYTEA,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, key)
);

CREATE INDEX IF NOT EXISTS idx_idempotency_keys_created ON idempotency_keys (created_at);
