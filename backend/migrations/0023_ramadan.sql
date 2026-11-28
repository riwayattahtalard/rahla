-- Ramadan season: what changes from one country to the next, set by an
-- admin as the authorities announce it, plus our own announcements and the
-- circles' shared khatm.

-- The day a Hijri month begins in a country, once the crescent is sighted
-- (or the authority announces it). The app computes the Hijri calendar on the
-- phone and uses the latest entry to shift it by a day when needed.
-- country_code: ISO 3166-1 alpha-2, or '*' for every country without its own.
CREATE TABLE IF NOT EXISTS hijri_month_starts (
    country_code VARCHAR(2) NOT NULL,
    hijri_year INTEGER NOT NULL CHECK (hijri_year BETWEEN 1400 AND 1600),
    hijri_month INTEGER NOT NULL CHECK (hijri_month BETWEEN 1 AND 12),
    starts_on DATE NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (country_code, hijri_year, hijri_month)
);

-- Zakat al-Fitr per person, as fixed by the country's authority (never a
-- figure of ours). The app shows the source next to the amount.
CREATE TABLE IF NOT EXISTS zakat_fitr (
    country_code VARCHAR(2) PRIMARY KEY,
    amount NUMERIC(10, 2) NOT NULL CHECK (amount > 0),
    currency VARCHAR(3) NOT NULL,
    source TEXT NOT NULL DEFAULT '',
    hijri_year INTEGER NOT NULL DEFAULT 0,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Messages from the Rahla team ("Ramadan starts tomorrow", "Eid Mubarak").
-- The app fetches them in the background and shows them as notifications:
-- our own push, without a third-party service. Empty lang/country = everyone.
CREATE TABLE IF NOT EXISTS announcements (
    id SERIAL PRIMARY KEY,
    title VARCHAR(120) NOT NULL,
    body TEXT NOT NULL DEFAULT '',
    lang VARCHAR(2) NOT NULL DEFAULT '',
    country_code VARCHAR(2) NOT NULL DEFAULT '',
    starts_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ends_at TIMESTAMP WITH TIME ZONE,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_announcements_starts ON announcements(starts_at);

-- A khatm shared by a circle: the 30 juz are split between the members, each
-- takes one (or more) and marks it read.
CREATE TABLE IF NOT EXISTS circle_khatms (
    id SERIAL PRIMARY KEY,
    circle_id UUID NOT NULL REFERENCES circles(id) ON DELETE CASCADE,
    title VARCHAR(80) NOT NULL DEFAULT '',
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP WITH TIME ZONE
);
CREATE INDEX IF NOT EXISTS idx_circle_khatms_circle ON circle_khatms(circle_id);

CREATE TABLE IF NOT EXISTS circle_khatm_parts (
    khatm_id INTEGER NOT NULL REFERENCES circle_khatms(id) ON DELETE CASCADE,
    juz INTEGER NOT NULL CHECK (juz BETWEEN 1 AND 30),
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    claimed_at TIMESTAMP WITH TIME ZONE,
    done_at TIMESTAMP WITH TIME ZONE,
    PRIMARY KEY (khatm_id, juz)
);
CREATE INDEX IF NOT EXISTS idx_circle_khatm_parts_user ON circle_khatm_parts(user_id);
