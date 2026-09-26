-- Self-hosted crash reporting: identical errors are grouped by fingerprint.
CREATE TABLE IF NOT EXISTS crash_reports (
    id SERIAL PRIMARY KEY,
    fingerprint TEXT NOT NULL UNIQUE,
    message TEXT NOT NULL,
    stack TEXT NOT NULL DEFAULT '',
    platform VARCHAR(20) NOT NULL DEFAULT '',
    app_version VARCHAR(40) NOT NULL DEFAULT '',
    is_fatal BOOLEAN NOT NULL DEFAULT false,
    context JSONB NOT NULL DEFAULT '{}',
    occurrences INTEGER NOT NULL DEFAULT 1,
    affected_users INTEGER NOT NULL DEFAULT 0,
    first_seen TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    last_seen TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    resolved_at TIMESTAMP WITH TIME ZONE
);
CREATE TABLE IF NOT EXISTS crash_report_users (
    crash_id INTEGER NOT NULL REFERENCES crash_reports(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    PRIMARY KEY (crash_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_crash_last_seen ON crash_reports(last_seen DESC);
