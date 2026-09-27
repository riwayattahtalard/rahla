-- Kids mode (Noorani Qaida). Children have no account: each profile belongs
-- to a parent user and is deleted with it. The curriculum itself is generated
-- by the backend (domain/qaida.go), so only progress is stored here.
CREATE TABLE IF NOT EXISTS kid_profiles (
    id SERIAL PRIMARY KEY,
    parent_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(40) NOT NULL,
    avatar VARCHAR(20) NOT NULL DEFAULT 'cat',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_kid_profiles_parent ON kid_profiles(parent_id);

CREATE TABLE IF NOT EXISTS kid_lesson_progress (
    kid_id INTEGER NOT NULL REFERENCES kid_profiles(id) ON DELETE CASCADE,
    lesson_key VARCHAR(40) NOT NULL,
    stars SMALLINT NOT NULL CHECK (stars BETWEEN 1 AND 3),
    attempts INTEGER NOT NULL DEFAULT 1,
    completed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (kid_id, lesson_key)
);
