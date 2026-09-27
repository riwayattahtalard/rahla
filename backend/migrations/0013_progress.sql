-- Gamification ("the Path"): one XP currency, one daily goal, one streak,
-- consistency leagues and daily quests. Days are the user's local calendar days.

CREATE TABLE IF NOT EXISTS user_progress (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    daily_goal INTEGER NOT NULL DEFAULT 20 CHECK (daily_goal BETWEEN 5 AND 200),
    goal_set BOOLEAN NOT NULL DEFAULT false,
    timezone VARCHAR(64) NOT NULL DEFAULT 'UTC',
    total_xp INTEGER NOT NULL DEFAULT 0,
    current_streak INTEGER NOT NULL DEFAULT 0,
    longest_streak INTEGER NOT NULL DEFAULT 0,
    last_goal_day DATE,
    freezes INTEGER NOT NULL DEFAULT 0 CHECK (freezes BETWEEN 0 AND 2),
    league_tier INTEGER NOT NULL DEFAULT 0,
    league_week DATE,
    league_change INTEGER NOT NULL DEFAULT 0,  -- result of the last finished week: -1, 0, +1
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- XP earned per local day and source (learn, azkar, reading, quest…).
CREATE TABLE IF NOT EXISTS xp_daily (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    day DATE NOT NULL,
    source VARCHAR(20) NOT NULL,
    xp INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, day, source)
);

-- Per-day activity counters that daily quests are measured against.
CREATE TABLE IF NOT EXISTS daily_counters (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    day DATE NOT NULL,
    counter VARCHAR(30) NOT NULL,
    value INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, day, counter)
);

-- Days kept alive by a streak freeze (shown as ice in the streak calendar).
CREATE TABLE IF NOT EXISTS streak_frozen_days (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    day DATE NOT NULL,
    PRIMARY KEY (user_id, day)
);

CREATE TABLE IF NOT EXISTS quest_claims (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    day DATE NOT NULL,
    quest_key VARCHAR(30) NOT NULL,
    claimed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, day, quest_key)
);

-- End-of-section challenge ("the Path" gate between two courses).
CREATE TABLE IF NOT EXISTS learn_section_challenges (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    course_id INTEGER NOT NULL REFERENCES learn_courses(id) ON DELETE CASCADE,
    best_score REAL NOT NULL DEFAULT 0,
    attempts INTEGER NOT NULL DEFAULT 0,
    passed_at TIMESTAMP WITH TIME ZONE,
    PRIMARY KEY (user_id, course_id)
);
