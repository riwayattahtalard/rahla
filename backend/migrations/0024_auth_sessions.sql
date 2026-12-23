-- One row per signed-in device. The refresh token changes at every renewal
-- and only its SHA-256 is kept: a token used twice (copied from the device)
-- ends the session. previous_hash lets a client whose renewal answer was lost
-- on the network retry for a short while (see impl.refreshGrace).
CREATE TABLE IF NOT EXISTS auth_sessions (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    device_name VARCHAR(80) NOT NULL DEFAULT '',
    token_hash CHAR(64) NOT NULL,
    previous_hash CHAR(64),
    rotated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_used_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    revoked_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX IF NOT EXISTS idx_auth_sessions_user ON auth_sessions (user_id);
