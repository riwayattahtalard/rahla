-- The Path content: the rest of Juz 'Amma, Juz Tabarak, daily-life verses
-- and beloved long surahs, as sections after the four starter courses.
-- Long juz are split in two so each section ends with a challenge soon enough.
-- Idempotent: a course is matched by title, a lesson by (course, surah, start);
-- a lesson is skipped if its surah is missing or shorter than the range.

INSERT INTO learn_courses (title, title_ar, description, level, order_index, is_published)
SELECT 'Juz ''Amma — Completion I', 'إتمام جزء عمّ (١)', 'Nine more surahs of the 30th juz, from Al-Layl to Al-Bayyina.', 'intermediate', 5, true
WHERE NOT EXISTS (SELECT 1 FROM learn_courses WHERE title = 'Juz ''Amma — Completion I');
INSERT INTO learn_lessons (course_id, title, surah_number, ayah_start, ayah_end, order_index)
SELECT c.id,
       CASE WHEN v.whole THEN s.name_en ELSE s.name_en || ' (' || v.a || '–' || v.b || ')' END,
       v.surah, v.a, v.b, v.ord
FROM (VALUES (92, 1, 7, 1, false), (92, 8, 14, 2, false), (92, 15, 21, 3, false), (96, 1, 10, 4, false), (96, 11, 19, 5, false), (90, 1, 10, 6, false), (90, 11, 20, 7, false), (86, 1, 9, 8, false), (86, 10, 17, 9, false), (82, 1, 10, 10, false), (82, 11, 19, 11, false), (85, 1, 8, 12, false), (85, 9, 15, 13, false), (85, 16, 22, 14, false), (84, 1, 9, 15, false), (84, 10, 17, 16, false), (84, 18, 25, 17, false), (88, 1, 9, 18, false), (88, 10, 18, 19, false), (88, 19, 26, 20, false), (98, 1, 8, 21, true)) AS v(surah, a, b, ord, whole)
JOIN learn_courses c ON c.title = 'Juz ''Amma — Completion I'
JOIN surahs s ON s.number = v.surah AND s.ayahs_count >= v.b
WHERE NOT EXISTS (SELECT 1 FROM learn_lessons l WHERE l.course_id = c.id AND l.surah_number = v.surah AND l.ayah_start = v.a);

INSERT INTO learn_courses (title, title_ar, description, level, order_index, is_published)
SELECT 'Juz ''Amma — Completion II', 'إتمام جزء عمّ (٢)', 'The longest surahs of the 30th juz, up to An-Naba'': the juz is complete.', 'intermediate', 6, true
WHERE NOT EXISTS (SELECT 1 FROM learn_courses WHERE title = 'Juz ''Amma — Completion II');
INSERT INTO learn_lessons (course_id, title, surah_number, ayah_start, ayah_end, order_index)
SELECT c.id,
       CASE WHEN v.whole THEN s.name_en ELSE s.name_en || ' (' || v.a || '–' || v.b || ')' END,
       v.surah, v.a, v.b, v.ord
FROM (VALUES (89, 1, 10, 1, false), (89, 11, 20, 2, false), (89, 21, 30, 3, false), (81, 1, 10, 4, false), (81, 11, 20, 5, false), (81, 21, 29, 6, false), (83, 1, 9, 7, false), (83, 10, 18, 8, false), (83, 19, 27, 9, false), (83, 28, 36, 10, false), (80, 1, 9, 11, false), (80, 10, 18, 12, false), (80, 19, 26, 13, false), (80, 27, 34, 14, false), (80, 35, 42, 15, false), (79, 1, 10, 16, false), (79, 11, 19, 17, false), (79, 20, 28, 18, false), (79, 29, 37, 19, false), (79, 38, 46, 20, false), (78, 1, 10, 21, false), (78, 11, 20, 22, false), (78, 21, 30, 23, false), (78, 31, 40, 24, false)) AS v(surah, a, b, ord, whole)
JOIN learn_courses c ON c.title = 'Juz ''Amma — Completion II'
JOIN surahs s ON s.number = v.surah AND s.ayahs_count >= v.b
WHERE NOT EXISTS (SELECT 1 FROM learn_lessons l WHERE l.course_id = c.id AND l.surah_number = v.surah AND l.ayah_start = v.a);

INSERT INTO learn_courses (title, title_ar, description, level, order_index, is_published)
SELECT 'Juz Tabarak — I', 'جزء تبارك (١)', 'Al-Mulk, the surah that intercedes for its companion, then Al-Qalam to Nuh.', 'advanced', 7, true
WHERE NOT EXISTS (SELECT 1 FROM learn_courses WHERE title = 'Juz Tabarak — I');
INSERT INTO learn_lessons (course_id, title, surah_number, ayah_start, ayah_end, order_index)
SELECT c.id,
       CASE WHEN v.whole THEN s.name_en ELSE s.name_en || ' (' || v.a || '–' || v.b || ')' END,
       v.surah, v.a, v.b, v.ord
FROM (VALUES (67, 1, 10, 1, false), (67, 11, 20, 2, false), (67, 21, 30, 3, false), (68, 1, 9, 4, false), (68, 10, 18, 5, false), (68, 19, 27, 6, false), (68, 28, 36, 7, false), (68, 37, 44, 8, false), (68, 45, 52, 9, false), (69, 1, 9, 10, false), (69, 10, 18, 11, false), (69, 19, 27, 12, false), (69, 28, 36, 13, false), (69, 37, 44, 14, false), (69, 45, 52, 15, false), (70, 1, 9, 16, false), (70, 10, 18, 17, false), (70, 19, 27, 18, false), (70, 28, 36, 19, false), (70, 37, 44, 20, false), (71, 1, 10, 21, false), (71, 11, 19, 22, false), (71, 20, 28, 23, false)) AS v(surah, a, b, ord, whole)
JOIN learn_courses c ON c.title = 'Juz Tabarak — I'
JOIN surahs s ON s.number = v.surah AND s.ayahs_count >= v.b
WHERE NOT EXISTS (SELECT 1 FROM learn_lessons l WHERE l.course_id = c.id AND l.surah_number = v.surah AND l.ayah_start = v.a);

INSERT INTO learn_courses (title, title_ar, description, level, order_index, is_published)
SELECT 'Juz Tabarak — II', 'جزء تبارك (٢)', 'From Al-Jinn to Al-Mursalat: the 29th juz is complete.', 'advanced', 8, true
WHERE NOT EXISTS (SELECT 1 FROM learn_courses WHERE title = 'Juz Tabarak — II');
INSERT INTO learn_lessons (course_id, title, surah_number, ayah_start, ayah_end, order_index)
SELECT c.id,
       CASE WHEN v.whole THEN s.name_en ELSE s.name_en || ' (' || v.a || '–' || v.b || ')' END,
       v.surah, v.a, v.b, v.ord
FROM (VALUES (72, 1, 10, 1, false), (72, 11, 19, 2, false), (72, 20, 28, 3, false), (73, 1, 10, 4, false), (73, 11, 20, 5, false), (74, 1, 10, 6, false), (74, 11, 20, 7, false), (74, 21, 29, 8, false), (74, 30, 38, 9, false), (74, 39, 47, 10, false), (74, 48, 56, 11, false), (75, 1, 10, 12, false), (75, 11, 20, 13, false), (75, 21, 30, 14, false), (75, 31, 40, 15, false), (76, 1, 8, 16, false), (76, 9, 16, 17, false), (76, 17, 24, 18, false), (76, 25, 31, 19, false), (77, 1, 10, 20, false), (77, 11, 20, 21, false), (77, 21, 30, 22, false), (77, 31, 40, 23, false), (77, 41, 50, 24, false)) AS v(surah, a, b, ord, whole)
JOIN learn_courses c ON c.title = 'Juz Tabarak — II'
JOIN surahs s ON s.number = v.surah AND s.ayahs_count >= v.b
WHERE NOT EXISTS (SELECT 1 FROM learn_lessons l WHERE l.course_id = c.id AND l.surah_number = v.surah AND l.ayah_start = v.a);

INSERT INTO learn_courses (title, title_ar, description, level, order_index, is_published)
SELECT 'Verses for Daily Life', 'آيات من الحياة اليومية', 'Short passages to live by: faith, parents, character, reflection, and the Friday verses of Al-Kahf.', 'intermediate', 9, true
WHERE NOT EXISTS (SELECT 1 FROM learn_courses WHERE title = 'Verses for Daily Life');
INSERT INTO learn_lessons (course_id, title, surah_number, ayah_start, ayah_end, order_index)
SELECT c.id,
       CASE WHEN v.whole THEN s.name_en ELSE s.name_en || ' (' || v.a || '–' || v.b || ')' END,
       v.surah, v.a, v.b, v.ord
FROM (VALUES (2, 1, 5, 1, false), (18, 1, 5, 2, false), (18, 6, 10, 3, false), (18, 101, 105, 4, false), (18, 106, 110, 5, false), (17, 23, 25, 6, false), (31, 12, 15, 7, false), (31, 16, 19, 8, false), (49, 10, 13, 9, false), (3, 190, 194, 10, false), (25, 63, 67, 11, false)) AS v(surah, a, b, ord, whole)
JOIN learn_courses c ON c.title = 'Verses for Daily Life'
JOIN surahs s ON s.number = v.surah AND s.ayahs_count >= v.b
WHERE NOT EXISTS (SELECT 1 FROM learn_lessons l WHERE l.course_id = c.id AND l.surah_number = v.surah AND l.ayah_start = v.a);

INSERT INTO learn_courses (title, title_ar, description, level, order_index, is_published)
SELECT 'Beloved Surahs', 'سور محبّبة', 'Ya-Sin, Ar-Rahman and Al-Waqi''a, memorised passage by passage.', 'advanced', 10, true
WHERE NOT EXISTS (SELECT 1 FROM learn_courses WHERE title = 'Beloved Surahs');
INSERT INTO learn_lessons (course_id, title, surah_number, ayah_start, ayah_end, order_index)
SELECT c.id,
       CASE WHEN v.whole THEN s.name_en ELSE s.name_en || ' (' || v.a || '–' || v.b || ')' END,
       v.surah, v.a, v.b, v.ord
FROM (VALUES (36, 1, 10, 1, false), (36, 11, 20, 2, false), (36, 21, 29, 3, false), (36, 30, 38, 4, false), (36, 39, 47, 5, false), (36, 48, 56, 6, false), (36, 57, 65, 7, false), (36, 66, 74, 8, false), (36, 75, 83, 9, false), (55, 1, 10, 10, false), (55, 11, 20, 11, false), (55, 21, 30, 12, false), (55, 31, 40, 13, false), (55, 41, 50, 14, false), (55, 51, 60, 15, false), (55, 61, 69, 16, false), (55, 70, 78, 17, false), (56, 1, 10, 18, false), (56, 11, 20, 19, false), (56, 21, 30, 20, false), (56, 31, 40, 21, false), (56, 41, 50, 22, false), (56, 51, 60, 23, false), (56, 61, 69, 24, false), (56, 70, 78, 25, false), (56, 79, 87, 26, false), (56, 88, 96, 27, false)) AS v(surah, a, b, ord, whole)
JOIN learn_courses c ON c.title = 'Beloved Surahs'
JOIN surahs s ON s.number = v.surah AND s.ayahs_count >= v.b
WHERE NOT EXISTS (SELECT 1 FROM learn_lessons l WHERE l.course_id = c.id AND l.surah_number = v.surah AND l.ayah_start = v.a);
