-- Arabic alphabet course. These tables used to be created by the manual
-- script migrations_alphabet.sql, so a fresh install had no alphabet schema.
-- Idempotent: existing databases keep their tables and content.

CREATE TABLE IF NOT EXISTS alphabet_lessons (
    id           SERIAL PRIMARY KEY,
    title        VARCHAR(100) NOT NULL,
    description  TEXT,
    order_index  INT NOT NULL DEFAULT 0,
    difficulty   VARCHAR(20) NOT NULL DEFAULT 'beginner'
                   CHECK (difficulty IN ('beginner','intermediate','advanced')),
    letter_focus VARCHAR(10),
    created_at   TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS alphabet_exercises (
    id            SERIAL PRIMARY KEY,
    lesson_id     INT NOT NULL REFERENCES alphabet_lessons(id) ON DELETE CASCADE,
    type          VARCHAR(30) NOT NULL
                    CHECK (type IN ('multiple_choice','matching','speaking')),
    order_index   INT NOT NULL DEFAULT 0,
    question      TEXT NOT NULL,
    expected_text VARCHAR(200),
    options       JSONB DEFAULT '[]',
    points        INT NOT NULL DEFAULT 10,
    created_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_exercise_progress (
    id               BIGSERIAL PRIMARY KEY,
    user_id          UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    exercise_id      INT NOT NULL REFERENCES alphabet_exercises(id) ON DELETE CASCADE,
    lesson_id        INT NOT NULL REFERENCES alphabet_lessons(id) ON DELETE CASCADE,
    is_correct       BOOLEAN NOT NULL,
    score            NUMERIC(5,2),
    transcribed_text TEXT,
    time_spent_ms    INT,
    attempt_number   INT NOT NULL DEFAULT 1,
    created_at       TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_lesson_status (
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    lesson_id       INT NOT NULL REFERENCES alphabet_lessons(id) ON DELETE CASCADE,
    exercises_total INT NOT NULL DEFAULT 0,
    exercises_done  INT NOT NULL DEFAULT 0,
    best_score      NUMERIC(5,2),
    completed_at    TIMESTAMPTZ,
    PRIMARY KEY (user_id, lesson_id)
);

CREATE INDEX IF NOT EXISTS idx_exercise_progress_user_lesson
    ON user_exercise_progress(user_id, lesson_id);
CREATE INDEX IF NOT EXISTS idx_alphabet_exercises_lesson_order
    ON alphabet_exercises(lesson_id, order_index);

-- Starter content, only on an empty course (the exercises reference lessons 1-5).
DO $seed$
BEGIN
IF NOT EXISTS (SELECT 1 FROM alphabet_lessons) THEN
-- ============================================================
-- Seed: 5 starter lessons
-- ============================================================
INSERT INTO alphabet_lessons (title, description, order_index, difficulty, letter_focus) VALUES
  ('Lesson 1: Alif & Ba',   'Learn the first two letters of the Arabic alphabet',  1, 'beginner',     'ا'),
  ('Lesson 2: Ta & Tha',    'Continue with Ta and Tha sounds',                      2, 'beginner',     'ت'),
  ('Lesson 3: Jeem & Ha',   'Learn the deep throat sounds',                         3, 'beginner',     'ج'),
  ('Lesson 4: Dal & Ra',    'Rolling and soft letters',                             4, 'beginner',     'د'),
  ('Lesson 5: Seen & Sheen','Sibilant sounds in Arabic',                            5, 'intermediate', 'س')
ON CONFLICT DO NOTHING;

-- ============================================================
-- Seed: Exercises for Lesson 1
-- ============================================================
INSERT INTO alphabet_exercises (lesson_id, type, order_index, question, expected_text, options, points) VALUES
  (1, 'multiple_choice', 1, 'Which letter is "Alif"?', NULL,
    '[{"id":1,"text":"ا","is_correct":true},{"id":2,"text":"ب","is_correct":false},{"id":3,"text":"ت","is_correct":false},{"id":4,"text":"ث","is_correct":false}]',
    10),
  (1, 'multiple_choice', 2, 'Which letter is "Ba"?', NULL,
    '[{"id":1,"text":"ا","is_correct":false},{"id":2,"text":"ب","is_correct":true},{"id":3,"text":"ن","is_correct":false},{"id":4,"text":"ي","is_correct":false}]',
    10),
  (1, 'speaking', 3, 'Say the letter "Alif" out loud', 'ا', NULL, 20),
  (1, 'speaking', 4, 'Say the letter "Ba" out loud',   'ب', NULL, 20),
  (1, 'multiple_choice', 5, 'How many dots does "Ba" have?', NULL,
    '[{"id":1,"text":"0","is_correct":false},{"id":2,"text":"1","is_correct":true},{"id":3,"text":"2","is_correct":false},{"id":4,"text":"3","is_correct":false}]',
    10)
ON CONFLICT DO NOTHING;

-- ============================================================
-- Seed: Exercises for Lesson 2
-- ============================================================
INSERT INTO alphabet_exercises (lesson_id, type, order_index, question, expected_text, options, points) VALUES
  (2, 'multiple_choice', 1, 'Which letter is "Ta"?', NULL,
    '[{"id":1,"text":"ت","is_correct":true},{"id":2,"text":"ث","is_correct":false},{"id":3,"text":"ب","is_correct":false},{"id":4,"text":"ن","is_correct":false}]',
    10),
  (2, 'multiple_choice', 2, 'Which letter is "Tha"?', NULL,
    '[{"id":1,"text":"ت","is_correct":false},{"id":2,"text":"ث","is_correct":true},{"id":3,"text":"ب","is_correct":false},{"id":4,"text":"خ","is_correct":false}]',
    10),
  (2, 'speaking', 3, 'Say the letter "Ta" out loud',  'ت', NULL, 20),
  (2, 'speaking', 4, 'Say the letter "Tha" out loud', 'ث', NULL, 20)
ON CONFLICT DO NOTHING;

-- ============================================================
-- Seed: Exercises for Lesson 3
-- ============================================================
INSERT INTO alphabet_exercises (lesson_id, type, order_index, question, expected_text, options, points) VALUES
  (3, 'multiple_choice', 1, 'Which letter is "Jeem"?', NULL,
    '[{"id":1,"text":"ج","is_correct":true},{"id":2,"text":"ح","is_correct":false},{"id":3,"text":"خ","is_correct":false},{"id":4,"text":"ع","is_correct":false}]',
    10),
  (3, 'multiple_choice', 2, 'Which letter makes the "H" throat sound?', NULL,
    '[{"id":1,"text":"ج","is_correct":false},{"id":2,"text":"ح","is_correct":true},{"id":3,"text":"هـ","is_correct":false},{"id":4,"text":"خ","is_correct":false}]',
    10),
  (3, 'multiple_choice', 3, 'Which letter is "Kha"?', NULL,
    '[{"id":1,"text":"ج","is_correct":false},{"id":2,"text":"ح","is_correct":false},{"id":3,"text":"خ","is_correct":true},{"id":4,"text":"غ","is_correct":false}]',
    10),
  (3, 'speaking', 4, 'Say the letter "Jeem" out loud',  'ج', NULL, 20),
  (3, 'speaking', 5, 'Say the letter "Ha" out loud',    'ح', NULL, 20)
ON CONFLICT DO NOTHING;

-- ============================================================
-- Seed: Exercises for Lesson 4
-- ============================================================
INSERT INTO alphabet_exercises (lesson_id, type, order_index, question, expected_text, options, points) VALUES
  (4, 'multiple_choice', 1, 'Which letter is "Dal"?', NULL,
    '[{"id":1,"text":"د","is_correct":true},{"id":2,"text":"ذ","is_correct":false},{"id":3,"text":"ر","is_correct":false},{"id":4,"text":"ز","is_correct":false}]',
    10),
  (4, 'multiple_choice', 2, 'Which letter is "Thal"?', NULL,
    '[{"id":1,"text":"د","is_correct":false},{"id":2,"text":"ذ","is_correct":true},{"id":3,"text":"ر","is_correct":false},{"id":4,"text":"ز","is_correct":false}]',
    10),
  (4, 'multiple_choice', 3, 'Which letter is "Ra"?', NULL,
    '[{"id":1,"text":"ز","is_correct":false},{"id":2,"text":"ذ","is_correct":false},{"id":3,"text":"ر","is_correct":true},{"id":4,"text":"د","is_correct":false}]',
    10),
  (4, 'speaking', 4, 'Say the letter "Dal" out loud',   'د', NULL, 20),
  (4, 'speaking', 5, 'Say the letter "Ra" out loud',    'ر', NULL, 20)
ON CONFLICT DO NOTHING;

-- ============================================================
-- Seed: Exercises for Lesson 5
-- ============================================================
INSERT INTO alphabet_exercises (lesson_id, type, order_index, question, expected_text, options, points) VALUES
  (5, 'multiple_choice', 1, 'Which letter is "Seen"?', NULL,
    '[{"id":1,"text":"س","is_correct":true},{"id":2,"text":"ش","is_correct":false},{"id":3,"text":"ص","is_correct":false},{"id":4,"text":"ض","is_correct":false}]',
    10),
  (5, 'multiple_choice', 2, 'Which letter is "Sheen"?', NULL,
    '[{"id":1,"text":"س","is_correct":false},{"id":2,"text":"ش","is_correct":true},{"id":3,"text":"ص","is_correct":false},{"id":4,"text":"ض","is_correct":false}]',
    10),
  (5, 'multiple_choice', 3, 'How many dots does "Sheen" have?', NULL,
    '[{"id":1,"text":"0","is_correct":false},{"id":2,"text":"1","is_correct":false},{"id":3,"text":"3","is_correct":true},{"id":4,"text":"2","is_correct":false}]',
    10),
  (5, 'speaking', 4, 'Say the letter "Seen" out loud',  'س', NULL, 20),
  (5, 'speaking', 5, 'Say the letter "Sheen" out loud', 'ش', NULL, 20)
ON CONFLICT DO NOTHING;
END IF;
END
$seed$;
