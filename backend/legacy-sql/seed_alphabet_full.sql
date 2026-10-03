-- ============================================================
-- Alphabet Learning - Full Curriculum (Lessons 6-28)
-- ============================================================

-- Lessons 6 to 28
INSERT INTO alphabet_lessons (title, description, order_index, difficulty, letter_focus) VALUES
  ('Lesson 6: Saad & Daad',  'Emphatic S and D sounds',                        6, 'intermediate', 'ص'),
  ('Lesson 7: Taa & Zaa',    'Emphatic T and Z sounds',                        7, 'intermediate', 'ط'),
  ('Lesson 8: Ain & Ghain',  'Deep throat and gargling sounds',                8, 'intermediate', 'ع'),
  ('Lesson 9: Fa & Qaf',     'Soft F and deep Q sounds',                       9, 'intermediate', 'ف'),
  ('Lesson 10: Kaf & Lam',   'Light K and L sounds',                           10, 'beginner',     'ك'),
  ('Lesson 11: Meem & Noon',  'Nasal M and N sounds',                          11, 'beginner',     'م'),
  ('Lesson 12: Ha & Waw',     'Soft H and W/U sounds',                         12, 'beginner',     'هـ'),
  ('Lesson 13: Ya',           'The final letter: Ya (Y/I)',                    13, 'beginner',     'ي'),
  ('Lesson 14: Review (Alif-Jeem)', 'Consolidating the first set of letters',  14, 'intermediate', 'All'),
  ('Lesson 15: Review (Ha-Zay)',    'Consolidating the second set of letters', 15, 'intermediate', 'All'),
  ('Lesson 16: Emphatic Review',    'Mastering the heavy letters',             16, 'advanced',     'ص ط ظ'),
  ('Lesson 17: Fatha (a)',    'Introduction to short vowels',                  17, 'beginner',     'َ'),
  ('Lesson 18: Kasra (i)',    'Learning the "i" sound',                        18, 'beginner',     'ِ'),
  ('Lesson 19: Damma (u)',    'Learning the "u" sound',                        19, 'beginner',     'ُ'),
  ('Lesson 20: Tanween Fatha','Double vowels: an',                             20, 'intermediate', 'ً'),
  ('Lesson 21: Tanween Kasra','Double vowels: in',                             21, 'intermediate', 'ٍ'),
  ('Lesson 22: Tanween Damma','Double vowels: un',                             22, 'intermediate', 'ٌ'),
  ('Lesson 23: Sukoon',       'The silence mark',                              23, 'intermediate', 'ْ'),
  ('Lesson 24: Shadda',       'The emphasis/doubling mark',                    24, 'advanced',     'ّ'),
  ('Lesson 25: Madd Alif',    'Long vowels: aa',                               25, 'advanced',     'ا'),
  ('Lesson 26: Madd Ya',      'Long vowels: ee',                               26, 'advanced',     'ي'),
  ('Lesson 27: Madd Waw',     'Long vowels: oo',                               27, 'advanced',     'و'),
  ('Lesson 28: Final Mastery','Final test of all rules',                       28, 'advanced',     'All')
ON CONFLICT DO NOTHING;

-- Exercises for Lesson 6 (Saad & Daad)
INSERT INTO alphabet_exercises (lesson_id, type, order_index, question, expected_text, options, points) VALUES
  (6, 'multiple_choice', 1, 'Which letter is "Saad"?', NULL,
    '[{"id":1,"text":"ص","is_correct":true},{"id":2,"text":"ض","is_correct":false},{"id":3,"text":"س","is_correct":false},{"id":4,"text":"ش","is_correct":false}]',
    10),
  (6, 'multiple_choice', 2, 'Which letter is "Daad"?', NULL,
    '[{"id":1,"text":"ص","is_correct":false},{"id":2,"text":"ض","is_correct":true},{"id":3,"text":"د","is_correct":false},{"id":4,"text":"ط","is_correct":false}]',
    10),
  (6, 'speaking', 3, 'Say the letter "Saad" out loud', 'ص', NULL, 20),
  (6, 'speaking', 4, 'Say the letter "Daad" out loud', 'ض', NULL, 20)
ON CONFLICT DO NOTHING;

-- Exercises for Lesson 7 (Taa & Zaa)
INSERT INTO alphabet_exercises (lesson_id, type, order_index, question, expected_text, options, points) VALUES
  (7, 'multiple_choice', 1, 'Which letter is "Taa"?', NULL,
    '[{"id":1,"text":"ط","is_correct":true},{"id":2,"text":"ظ","is_correct":false},{"id":3,"text":"ت","is_correct":false},{"id":4,"text":"د","is_correct":false}]',
    10),
  (7, 'multiple_choice', 2, 'Which letter is "Zaa"?', NULL,
    '[{"id":1,"text":"ط","is_correct":false},{"id":2,"text":"ظ","is_correct":true},{"id":3,"text":"ز","is_correct":false},{"id":4,"text":"ذ","is_correct":false}]',
    10),
  (7, 'speaking', 3, 'Say the letter "Taa" out loud', 'ط', NULL, 20),
  (7, 'speaking', 4, 'Say the letter "Zaa" out loud', 'ظ', NULL, 20)
ON CONFLICT DO NOTHING;

-- Exercises for Lesson 8 (Ain & Ghain)
INSERT INTO alphabet_exercises (lesson_id, type, order_index, question, expected_text, options, points) VALUES
  (8, 'multiple_choice', 1, 'Which letter is "Ain"?', NULL,
    '[{"id":1,"text":"ع","is_correct":true},{"id":2,"text":"غ","is_correct":false},{"id":3,"text":"أ","is_correct":false},{"id":4,"text":"هـ","is_correct":false}]',
    10),
  (8, 'multiple_choice', 2, 'Which letter is "Ghain"?', NULL,
    '[{"id":1,"text":"ع","is_correct":false},{"id":2,"text":"غ","is_correct":true},{"id":3,"text":"خ","is_correct":false},{"id":4,"text":"ق","is_correct":false}]',
    10),
  (8, 'speaking', 3, 'Say the letter "Ain" out loud', 'ع', NULL, 20),
  (8, 'speaking', 4, 'Say the letter "Ghain" out loud', 'غ', NULL, 20)
ON CONFLICT DO NOTHING;

-- Exercises for Lesson 9 (Fa & Qaf)
INSERT INTO alphabet_exercises (lesson_id, type, order_index, question, expected_text, options, points) VALUES
  (9, 'multiple_choice', 1, 'Which letter is "Fa"?', NULL,
    '[{"id":1,"text":"ف","is_correct":true},{"id":2,"text":"ق","is_correct":false},{"id":3,"text":"ك","is_correct":false},{"id":4,"text":"ل","is_correct":false}]',
    10),
  (9, 'multiple_choice', 2, 'Which letter is "Qaf"?', NULL,
    '[{"id":1,"text":"ف","is_correct":false},{"id":2,"text":"ق","is_correct":true},{"id":3,"text":"ك","is_correct":false},{"id":4,"text":"ع","is_correct":false}]',
    10),
  (9, 'speaking', 3, 'Say the letter "Fa" out loud', 'ف', NULL, 20),
  (9, 'speaking', 4, 'Say the letter "Qaf" out loud', 'ق', NULL, 20)
ON CONFLICT DO NOTHING;
