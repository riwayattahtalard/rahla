-- ============================================================
-- Alphabet Learning - Full Curriculum Exercises (Lessons 10-28)
-- ============================================================

-- Exercises for Lesson 10 (Kaf & Lam)
INSERT INTO alphabet_exercises (lesson_id, type, order_index, question, expected_text, options, points) VALUES
  (10, 'multiple_choice', 1, 'Which letter is "Kaf"?', NULL,
    '[{"id":1,"text":"ك","is_correct":true},{"id":2,"text":"ل","is_correct":false},{"id":3,"text":"ق","is_correct":false},{"id":4,"text":"ف","is_correct":false}]',
    10),
  (10, 'multiple_choice', 2, 'Which letter is "Lam"?', NULL,
    '[{"id":1,"text":"ك","is_correct":false},{"id":2,"text":"ل","is_correct":true},{"id":3,"text":"ا","is_correct":false},{"id":4,"text":"ن","is_correct":false}]',
    10),
  (10, 'speaking', 3, 'Say the letter "Kaf" out loud', 'ك', NULL, 20),
  (10, 'speaking', 4, 'Say the letter "Lam" out loud', 'ل', NULL, 20)
ON CONFLICT DO NOTHING;

-- Exercises for Lesson 11 (Meem & Noon)
INSERT INTO alphabet_exercises (lesson_id, type, order_index, question, expected_text, options, points) VALUES
  (11, 'multiple_choice', 1, 'Which letter is "Meem"?', NULL,
    '[{"id":1,"text":"م","is_correct":true},{"id":2,"text":"ن","is_correct":false},{"id":3,"text":"و","is_correct":false},{"id":4,"text":"ل","is_correct":false}]',
    10),
  (11, 'multiple_choice', 2, 'Which letter is "Noon"?', NULL,
    '[{"id":1,"text":"م","is_correct":false},{"id":2,"text":"ن","is_correct":true},{"id":3,"text":"ت","is_correct":false},{"id":4,"text":"ب","is_correct":false}]',
    10),
  (11, 'speaking', 3, 'Say the letter "Meem" out loud', 'م', NULL, 20),
  (11, 'speaking', 4, 'Say the letter "Noon" out loud', 'ن', NULL, 20)
ON CONFLICT DO NOTHING;

-- Exercises for Lesson 12 (Ha & Waw)
INSERT INTO alphabet_exercises (lesson_id, type, order_index, question, expected_text, options, points) VALUES
  (12, 'multiple_choice', 1, 'Which letter is "Ha" (soft)?', NULL,
    '[{"id":1,"text":"هـ","is_correct":true},{"id":2,"text":"ح","is_correct":false},{"id":3,"text":"خ","is_correct":false},{"id":4,"text":"ع","is_correct":false}]',
    10),
  (12, 'multiple_choice', 2, 'Which letter is "Waw"?', NULL,
    '[{"id":1,"text":"و","is_correct":true},{"id":2,"text":"ر","is_correct":false},{"id":3,"text":"ز","is_correct":false},{"id":4,"text":"د","is_correct":false}]',
    10),
  (12, 'speaking', 3, 'Say the letter "Ha" out loud', 'هـ', NULL, 20),
  (12, 'speaking', 4, 'Say the letter "Waw" out loud', 'و', NULL, 20)
ON CONFLICT DO NOTHING;

-- Exercises for Lesson 13 (Ya)
INSERT INTO alphabet_exercises (lesson_id, type, order_index, question, expected_text, options, points) VALUES
  (13, 'multiple_choice', 1, 'Which letter is "Ya"?', NULL,
    '[{"id":1,"text":"ي","is_correct":true},{"id":2,"text":"ن","is_correct":false},{"id":3,"text":"ت","is_correct":false},{"id":4,"text":"ب","is_correct":false}]',
    10),
  (13, 'multiple_choice', 2, 'How many dots does "Ya" have at the bottom?', NULL,
    '[{"id":1,"text":"1","is_correct":false},{"id":2,"text":"2","is_correct":true},{"id":3,"text":"3","is_correct":false},{"id":4,"text":"0","is_correct":false}]',
    10),
  (13, 'speaking', 3, 'Say the letter "Ya" out loud', 'ي', NULL, 20)
ON CONFLICT DO NOTHING;

-- Exercises for Lesson 17 (Fatha)
INSERT INTO alphabet_exercises (lesson_id, type, order_index, question, expected_text, options, points) VALUES
  (17, 'multiple_choice', 1, 'Which mark is the "Fatha"?', NULL,
    '[{"id":1,"text":"َ","is_correct":true},{"id":2,"text":"ِ","is_correct":false},{"id":3,"text":"ُ","is_correct":false},{"id":4,"text":"ْ","is_correct":false}]',
    10),
  (17, 'speaking', 2, 'Say "Ba" with a Fatha (Ba)', 'بَ', NULL, 20)
ON CONFLICT DO NOTHING;

-- Exercises for Lesson 18 (Kasra)
INSERT INTO alphabet_exercises (lesson_id, type, order_index, question, expected_text, options, points) VALUES
  (18, 'multiple_choice', 1, 'Which mark is the "Kasra"?', NULL,
    '[{"id":1,"text":"َ","is_correct":false},{"id":2,"text":"ِ","is_correct":true},{"id":3,"text":"ُ","is_correct":false},{"id":4,"text":"ّ","is_correct":false}]',
    10),
  (18, 'speaking', 2, 'Say "Ba" with a Kasra (Bi)', 'بِ', NULL, 20)
ON CONFLICT DO NOTHING;

-- Exercises for Lesson 19 (Damma)
INSERT INTO alphabet_exercises (lesson_id, type, order_index, question, expected_text, options, points) VALUES
  (19, 'multiple_choice', 1, 'Which mark is the "Damma"?', NULL,
    '[{"id":1,"text":"َ","is_correct":false},{"id":2,"text":"ِ","is_correct":false},{"id":3,"text":"ُ","is_correct":true},{"id":4,"text":"ً","is_correct":false}]',
    10),
  (19, 'speaking', 2, 'Say "Ba" with a Damma (Bu)', 'بُ', NULL, 20)
ON CONFLICT DO NOTHING;
