-- Quran learning module: courses → lessons (ayah ranges), recitation attempts,
-- and per-ayah spaced-repetition state.
-- Run once against an existing database:
--   docker exec -i quarn_db psql -U quarn_user -d quarn_db < backend/migrations_learn.sql
-- Idempotent: safe to run again (the starter program is only seeded when empty).

CREATE TABLE IF NOT EXISTS learn_courses (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    title_ar VARCHAR(255) NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    level VARCHAR(20) NOT NULL DEFAULT 'beginner',
    order_index INTEGER NOT NULL DEFAULT 0,
    is_published BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS learn_lessons (
    id SERIAL PRIMARY KEY,
    course_id INTEGER NOT NULL REFERENCES learn_courses(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    surah_number INTEGER NOT NULL REFERENCES surahs(number),
    ayah_start INTEGER NOT NULL,
    ayah_end INTEGER NOT NULL,
    order_index INTEGER NOT NULL DEFAULT 0,
    -- Average word accuracy (0..1) needed in memory mode to master the lesson.
    pass_score REAL NOT NULL DEFAULT 0.8,
    CHECK (ayah_start >= 1 AND ayah_end >= ayah_start),
    CHECK (pass_score > 0 AND pass_score <= 1)
);
CREATE INDEX IF NOT EXISTS idx_learn_lessons_course ON learn_lessons(course_id, order_index);

CREATE TABLE IF NOT EXISTS learn_lesson_progress (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    lesson_id INTEGER NOT NULL REFERENCES learn_lessons(id) ON DELETE CASCADE,
    best_score REAL NOT NULL DEFAULT 0,
    attempts INTEGER NOT NULL DEFAULT 0,
    modes_done TEXT[] NOT NULL DEFAULT '{}',
    completed_at TIMESTAMP WITH TIME ZONE,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, lesson_id)
);

-- Spaced repetition (SM-2 style) state, one row per user and ayah.
CREATE TABLE IF NOT EXISTS learn_ayah_reviews (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    surah_number INTEGER NOT NULL,
    ayah_number INTEGER NOT NULL,
    ease REAL NOT NULL DEFAULT 2.5,
    interval_days INTEGER NOT NULL DEFAULT 0,
    repetitions INTEGER NOT NULL DEFAULT 0,
    lapses INTEGER NOT NULL DEFAULT 0,
    last_score REAL,
    due_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, surah_number, ayah_number)
);
CREATE INDEX IF NOT EXISTS idx_learn_reviews_due ON learn_ayah_reviews(user_id, due_at);

CREATE TABLE IF NOT EXISTS learn_attempts (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    lesson_id INTEGER REFERENCES learn_lessons(id) ON DELETE SET NULL,
    surah_number INTEGER NOT NULL,
    ayah_number INTEGER NOT NULL,
    mode VARCHAR(20) NOT NULL,
    score REAL NOT NULL,
    word_results JSONB NOT NULL DEFAULT '[]',
    transcript TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_learn_attempts_user ON learn_attempts(user_id, created_at DESC);

-- ── Starter program ─────────────────────────────────────────────────────────
-- Seeded only when there are no courses yet. Lessons whose surah is missing
-- (partial Quran seed) or whose range exceeds the surah length are skipped.
DO $$
DECLARE
    c1 INT; c2 INT; c3 INT; c4 INT;
BEGIN
    IF EXISTS (SELECT 1 FROM learn_courses) THEN
        RETURN;
    END IF;

    INSERT INTO learn_courses (title, title_ar, description, level, order_index)
    VALUES ('Foundations', 'الأساسيات', 'Al-Fatiha and the three Quls — the surahs every prayer relies on.', 'beginner', 1)
    RETURNING id INTO c1;
    INSERT INTO learn_courses (title, title_ar, description, level, order_index)
    VALUES ('Juz ''Amma — Short Surahs', 'جزء عمّ — السور القصيرة', 'Build confidence with the shortest surahs of the 30th juz.', 'beginner', 2)
    RETURNING id INTO c2;
    INSERT INTO learn_courses (title, title_ar, description, level, order_index)
    VALUES ('Juz ''Amma — Longer Surahs', 'جزء عمّ — السور الأطول', 'Longer passages split into memorisable portions.', 'intermediate', 3)
    RETURNING id INTO c3;
    INSERT INTO learn_courses (title, title_ar, description, level, order_index)
    VALUES ('Essential Verses', 'آيات أساسية', 'Ayat al-Kursi, the end of Al-Baqarah and other verses of daily protection.', 'intermediate', 4)
    RETURNING id INTO c4;

    INSERT INTO learn_lessons (course_id, title, surah_number, ayah_start, ayah_end, order_index)
    SELECT v.course_id, v.title, v.surah, v.a_start, v.a_end, v.ord
    FROM (VALUES
        (c1, 'Al-Fatiha (1–4)',        1,   1, 4, 1),
        (c1, 'Al-Fatiha (5–7)',        1,   5, 7, 2),
        (c1, 'Al-Ikhlas',            112,   1, 4, 3),
        (c1, 'Al-Falaq',             113,   1, 5, 4),
        (c1, 'An-Nas',               114,   1, 6, 5),

        (c2, 'Al-Kawthar',           108,   1, 3, 1),
        (c2, 'Al-''Asr',             103,   1, 3, 2),
        (c2, 'An-Nasr',              110,   1, 3, 3),
        (c2, 'Al-Masad',             111,   1, 5, 4),
        (c2, 'Al-Kafirun',           109,   1, 6, 5),
        (c2, 'Quraysh',              106,   1, 4, 6),
        (c2, 'Al-Fil',               105,   1, 5, 7),
        (c2, 'Al-Ma''un',            107,   1, 7, 8),
        (c2, 'Al-Qadr',               97,   1, 5, 9),
        (c2, 'Al-Humaza',            104,   1, 9, 10),

        (c3, 'At-Takathur',          102,   1, 8, 1),
        (c3, 'Az-Zalzala',            99,   1, 8, 2),
        (c3, 'Al-''Adiyat',          100,   1, 11, 3),
        (c3, 'Al-Qari''a',           101,   1, 11, 4),
        (c3, 'At-Tin',                95,   1, 8, 5),
        (c3, 'Ash-Sharh',             94,   1, 8, 6),
        (c3, 'Ad-Duha',               93,   1, 11, 7),
        (c3, 'Ash-Shams (1–8)',       91,   1, 8, 8),
        (c3, 'Ash-Shams (9–15)',      91,   9, 15, 9),
        (c3, 'Al-A''la (1–9)',        87,   1, 9, 10),
        (c3, 'Al-A''la (10–19)',      87,  10, 19, 11),

        (c4, 'Ayat al-Kursi',          2, 255, 255, 1),
        (c4, 'End of Al-Baqarah',      2, 285, 286, 2),
        (c4, 'Al-Hashr (22–24)',      59,  22, 24, 3)
    ) AS v(course_id, title, surah, a_start, a_end, ord)
    JOIN surahs s ON s.number = v.surah
    WHERE s.ayahs_count IS NULL OR v.a_end <= s.ayahs_count;
END $$;
