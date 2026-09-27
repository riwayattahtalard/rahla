package postgres

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"strings"
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/google/uuid"
	"github.com/jmoiron/sqlx"
	"github.com/lib/pq"
)

type learnRepository struct {
	db *sqlx.DB
}

func NewLearnRepository(db *sqlx.DB) domain.LearnRepository {
	return &learnRepository{db: db}
}

// ── Student side ─────────────────────────────────────────────────────────────

func (r *learnRepository) ListCourses(userID string, publishedOnly bool) ([]domain.LearnCourse, error) {
	courses := []domain.LearnCourse{}
	err := r.db.Select(&courses, `
		SELECT c.id, c.title, c.title_ar, c.description, c.level, c.order_index, c.is_published,
		       COUNT(l.id) AS lesson_count,
		       COUNT(p.completed_at) AS completed_lessons
		FROM learn_courses c
		LEFT JOIN learn_lessons l ON l.course_id = c.id
		LEFT JOIN learn_lesson_progress p ON p.lesson_id = l.id AND p.user_id = NULLIF($1, '')::uuid
		WHERE ($2 = false OR c.is_published)
		GROUP BY c.id
		ORDER BY c.order_index, c.id`, userID, publishedOnly)
	if err != nil {
		return nil, fmt.Errorf("list courses: %w", err)
	}
	return courses, nil
}

const lessonSelect = `
	SELECT l.id, l.course_id, l.title, l.surah_number, l.ayah_start, l.ayah_end,
	       l.order_index, l.pass_score,
	       COALESCE(s.name_ar, '') AS surah_name_ar, COALESCE(s.name_en, '') AS surah_name_en,
	       COALESCE(p.best_score, 0), COALESCE(p.attempts, 0),
	       COALESCE(p.modes_done, '{}'), p.completed_at
	FROM learn_lessons l
	LEFT JOIN surahs s ON s.number = l.surah_number
	LEFT JOIN learn_lesson_progress p ON p.lesson_id = l.id AND p.user_id = NULLIF($1, '')::uuid`

func scanLesson(rows interface{ Scan(...any) error }) (domain.LearnLesson, error) {
	var l domain.LearnLesson
	var completed sql.NullTime
	var modes pq.StringArray
	err := rows.Scan(&l.ID, &l.CourseID, &l.Title, &l.SurahNumber, &l.AyahStart, &l.AyahEnd,
		&l.OrderIndex, &l.PassScore, &l.SurahNameAr, &l.SurahNameEn,
		&l.BestScore, &l.Attempts, &modes, &completed)
	if err != nil {
		return l, err
	}
	l.ModesDone = []string(modes)
	if completed.Valid {
		t := completed.Time
		l.CompletedAt = &t
	}
	return l, nil
}

func (r *learnRepository) ListLessons(userID string, courseID int) ([]domain.LearnLesson, error) {
	rows, err := r.db.Query(lessonSelect+` WHERE l.course_id = $2 ORDER BY l.order_index, l.id`, userID, courseID)
	if err != nil {
		return nil, fmt.Errorf("list lessons: %w", err)
	}
	defer rows.Close()

	lessons := []domain.LearnLesson{}
	for rows.Next() {
		l, err := scanLesson(rows)
		if err != nil {
			return nil, fmt.Errorf("scan lesson: %w", err)
		}
		lessons = append(lessons, l)
	}
	return lessons, rows.Err()
}

func (r *learnRepository) GetLesson(userID string, lessonID int) (*domain.LearnLesson, error) {
	l, err := scanLesson(r.db.QueryRow(lessonSelect+` WHERE l.id = $2`, userID, lessonID))
	if err == sql.ErrNoRows {
		return nil, apperror.NotFound("lesson not found")
	}
	if err != nil {
		return nil, fmt.Errorf("get lesson: %w", err)
	}
	return &l, nil
}

func (r *learnRepository) SurahAyahCount(surah int) (int, error) {
	var n sql.NullInt64
	err := r.db.Get(&n, `SELECT ayahs_count FROM surahs WHERE number = $1`, surah)
	if err == sql.ErrNoRows {
		return 0, apperror.Validation(fmt.Sprintf("surah %d does not exist", surah))
	}
	if err != nil {
		return 0, fmt.Errorf("surah ayah count: %w", err)
	}
	return int(n.Int64), nil
}

func (r *learnRepository) SaveAttempts(userID string, lessonID *int, mode string, ayahs []domain.AyahAttempt) error {
	sessionID := uuid.New()
	tx, err := r.db.Beginx()
	if err != nil {
		return err
	}
	defer tx.Rollback()

	for _, a := range ayahs {
		if a.WordResults == nil {
			a.WordResults = []domain.WordResult{} // store [] rather than JSON null
		}
		words, err := json.Marshal(a.WordResults)
		if err != nil {
			return err
		}
		if _, err := tx.Exec(`
			INSERT INTO learn_attempts (user_id, lesson_id, surah_number, ayah_number, mode, score, word_results, transcript, session_id)
			VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
			userID, lessonID, a.SurahNumber, a.AyahNumber, mode, a.Score, words, a.Transcript, sessionID); err != nil {
			return fmt.Errorf("insert attempt: %w", err)
		}
	}
	return tx.Commit()
}

func (r *learnRepository) UpsertLessonProgress(userID string, lessonID int, mode string, score float64, passed, completed bool) error {
	_, err := r.db.Exec(`
		INSERT INTO learn_lesson_progress (user_id, lesson_id, best_score, attempts, modes_done, completed_at, updated_at)
		VALUES ($1, $2, $3, 1, CASE WHEN $6 THEN ARRAY[$4]::text[] ELSE '{}'::text[] END, CASE WHEN $5 THEN NOW() END, NOW())
		ON CONFLICT (user_id, lesson_id) DO UPDATE SET
			best_score   = GREATEST(learn_lesson_progress.best_score, EXCLUDED.best_score),
			attempts     = learn_lesson_progress.attempts + 1,
			modes_done   = CASE WHEN NOT $6 OR $4 = ANY(learn_lesson_progress.modes_done)
			                    THEN learn_lesson_progress.modes_done
			                    ELSE array_append(learn_lesson_progress.modes_done, $4) END,
			completed_at = COALESCE(learn_lesson_progress.completed_at, EXCLUDED.completed_at),
			updated_at   = NOW()`,
		userID, lessonID, score, mode, completed, passed)
	if err != nil {
		return fmt.Errorf("upsert lesson progress: %w", err)
	}
	return nil
}

func (r *learnRepository) GetReviews(userID string, keys [][2]int) (map[[2]int]domain.AyahReview, error) {
	out := map[[2]int]domain.AyahReview{}
	if len(keys) == 0 {
		return out, nil
	}
	// (surah, ayah) IN ((..),(..)) built from integers only — no user strings interpolated.
	pairs := make([]string, len(keys))
	for i, k := range keys {
		pairs[i] = fmt.Sprintf("(%d,%d)", k[0], k[1])
	}
	rows := []domain.AyahReview{}
	err := r.db.Select(&rows, `
		SELECT surah_number, ayah_number, ease, interval_days, repetitions, lapses, last_score, due_at
		FROM learn_ayah_reviews
		WHERE user_id = $1 AND (surah_number, ayah_number) IN (`+strings.Join(pairs, ",")+`)`, userID)
	if err != nil {
		return nil, fmt.Errorf("get reviews: %w", err)
	}
	for _, rv := range rows {
		out[[2]int{rv.SurahNumber, rv.AyahNumber}] = rv
	}
	return out, nil
}

func (r *learnRepository) SaveReviews(userID string, reviews []domain.AyahReview) error {
	tx, err := r.db.Beginx()
	if err != nil {
		return err
	}
	defer tx.Rollback()

	for _, rv := range reviews {
		if _, err := tx.Exec(`
			INSERT INTO learn_ayah_reviews
				(user_id, surah_number, ayah_number, ease, interval_days, repetitions, lapses, last_score, due_at, updated_at)
			VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
			ON CONFLICT (user_id, surah_number, ayah_number) DO UPDATE SET
				ease = EXCLUDED.ease, interval_days = EXCLUDED.interval_days,
				repetitions = EXCLUDED.repetitions, lapses = EXCLUDED.lapses,
				last_score = EXCLUDED.last_score, due_at = EXCLUDED.due_at, updated_at = NOW()`,
			userID, rv.SurahNumber, rv.AyahNumber, rv.Ease, rv.IntervalDays, rv.Repetitions,
			rv.Lapses, rv.LastScore, rv.DueAt); err != nil {
			return fmt.Errorf("save review: %w", err)
		}
	}
	return tx.Commit()
}

func (r *learnRepository) DueReviews(userID string, now time.Time, limit int) (*domain.ReviewQueue, error) {
	q := &domain.ReviewQueue{Items: []domain.AyahReview{}}
	if err := r.db.Get(&q.DueCount,
		`SELECT COUNT(*) FROM learn_ayah_reviews WHERE user_id = $1 AND due_at <= $2`, userID, now); err != nil {
		return nil, fmt.Errorf("count due reviews: %w", err)
	}
	err := r.db.Select(&q.Items, `
		SELECT r.surah_number, r.ayah_number, r.ease, r.interval_days, r.repetitions, r.lapses,
		       r.last_score, r.due_at,
		       COALESCE(s.name_ar, '') AS surah_name_ar, COALESCE(s.name_en, '') AS surah_name_en
		FROM learn_ayah_reviews r
		LEFT JOIN surahs s ON s.number = r.surah_number
		WHERE r.user_id = $1 AND r.due_at <= $2
		ORDER BY r.due_at, r.surah_number, r.ayah_number
		LIMIT $3`, userID, now, limit)
	if err != nil {
		return nil, fmt.Errorf("list due reviews: %w", err)
	}
	var next sql.NullTime
	if err := r.db.Get(&next, `SELECT MIN(due_at) FROM learn_ayah_reviews WHERE user_id = $1 AND due_at > $2`, userID, now); err != nil {
		return nil, fmt.Errorf("next review: %w", err)
	}
	if next.Valid {
		q.NextDueAt = &next.Time
	}
	return q, nil
}

// ── Admin ────────────────────────────────────────────────────────────────────

func (r *learnRepository) Stats(now time.Time) (*domain.LearnStats, error) {
	st := &domain.LearnStats{Lessons: []domain.LessonStat{}, HardestWords: []domain.WordMistakeStat{}}
	since := now.AddDate(0, 0, -7)
	if err := r.db.Get(st, `
		SELECT COUNT(DISTINCT user_id) AS active_learners_7d,
		       COUNT(DISTINCT COALESCE(session_id::text, user_id::text || date_trunc('minute', created_at)::text)) AS sessions_7d,
		       COALESCE(AVG(score), 0) AS avg_score_7d,
		       (SELECT COUNT(*) FROM learn_ayah_reviews WHERE due_at <= $2) AS due_reviews
		FROM learn_attempts WHERE created_at >= $1`, since, now); err != nil {
		return nil, fmt.Errorf("learn stats: %w", err)
	}
	if err := r.db.Select(&st.Lessons, `
		SELECT l.id AS lesson_id, l.title, c.title AS course_title,
		       COUNT(DISTINCT a.user_id) AS learners,
		       COUNT(a.id) AS attempts,
		       COALESCE(AVG(a.score), 0) AS avg_score,
		       (SELECT COUNT(*) FROM learn_lesson_progress p WHERE p.lesson_id = l.id AND p.completed_at IS NOT NULL) AS completions
		FROM learn_lessons l
		JOIN learn_courses c ON c.id = l.course_id
		LEFT JOIN learn_attempts a ON a.lesson_id = l.id
		GROUP BY l.id, c.id
		ORDER BY c.order_index, l.order_index`); err != nil {
		return nil, fmt.Errorf("lesson stats: %w", err)
	}
	// Words most often wrong or skipped (at least 3 recitations, to avoid noise).
	if err := r.db.Select(&st.HardestWords, `
		SELECT w->>'word' AS word, a.surah_number, a.ayah_number,
		       COUNT(*) FILTER (WHERE w->>'status' IN ('wrong', 'missing')) AS misses,
		       COUNT(*) AS seen,
		       COUNT(*) FILTER (WHERE w->>'status' IN ('wrong', 'missing'))::float / COUNT(*) AS miss_rate
		FROM learn_attempts a
		CROSS JOIN LATERAL jsonb_array_elements(
			CASE WHEN jsonb_typeof(a.word_results) = 'array' THEN a.word_results ELSE '[]'::jsonb END) w
		GROUP BY 1, 2, 3
		HAVING COUNT(*) >= 3 AND COUNT(*) FILTER (WHERE w->>'status' IN ('wrong', 'missing')) > 0
		ORDER BY miss_rate DESC, misses DESC
		LIMIT 20`); err != nil {
		return nil, fmt.Errorf("word stats: %w", err)
	}
	return st, nil
}

func (r *learnRepository) CreateCourse(c *domain.LearnCourse) error {
	return r.db.QueryRow(`
		INSERT INTO learn_courses (title, title_ar, description, level, order_index, is_published)
		VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
		c.Title, c.TitleAr, c.Description, c.Level, c.OrderIndex, c.IsPublished).Scan(&c.ID)
}

func (r *learnRepository) UpdateCourse(c *domain.LearnCourse) error {
	return expectOne("course")(r.db.Exec(`
		UPDATE learn_courses SET title = $2, title_ar = $3, description = $4, level = $5,
		       order_index = $6, is_published = $7
		WHERE id = $1`,
		c.ID, c.Title, c.TitleAr, c.Description, c.Level, c.OrderIndex, c.IsPublished))
}

func (r *learnRepository) DeleteCourse(id int) error {
	return expectOne("course")(r.db.Exec(`DELETE FROM learn_courses WHERE id = $1`, id))
}

func (r *learnRepository) CreateLesson(l *domain.LearnLesson) error {
	err := r.db.QueryRow(`
		INSERT INTO learn_lessons (course_id, title, surah_number, ayah_start, ayah_end, order_index, pass_score)
		VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
		l.CourseID, l.Title, l.SurahNumber, l.AyahStart, l.AyahEnd, l.OrderIndex, l.PassScore).Scan(&l.ID)
	if pqErr, ok := err.(*pq.Error); ok && pqErr.Code == "23503" {
		return apperror.Validation("course or surah does not exist")
	}
	return err
}

func (r *learnRepository) UpdateLesson(l *domain.LearnLesson) error {
	return expectOne("lesson")(r.db.Exec(`
		UPDATE learn_lessons SET course_id = $2, title = $3, surah_number = $4, ayah_start = $5,
		       ayah_end = $6, order_index = $7, pass_score = $8
		WHERE id = $1`,
		l.ID, l.CourseID, l.Title, l.SurahNumber, l.AyahStart, l.AyahEnd, l.OrderIndex, l.PassScore))
}

func (r *learnRepository) DeleteLesson(id int) error {
	return expectOne("lesson")(r.db.Exec(`DELETE FROM learn_lessons WHERE id = $1`, id))
}

// expectOne turns "0 rows affected" into a 404 for update/delete by id.
// Usage: expectOne("course")(db.Exec(...)).
func expectOne(what string) func(sql.Result, error) error {
	return func(res sql.Result, err error) error {
		return checkOne(res, err, what)
	}
}

func checkOne(res sql.Result, err error, what string) error {
	if err != nil {
		if pqErr, ok := err.(*pq.Error); ok && pqErr.Code == "23503" {
			return apperror.Validation("referenced course or surah does not exist")
		}
		return fmt.Errorf("%s: %w", what, err)
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return apperror.NotFound(what + " not found")
	}
	return nil
}

func (r *learnRepository) AllReviews(userID string) (map[[2]int]domain.AyahReview, error) {
	rows := []domain.AyahReview{}
	if err := r.db.Select(&rows, `
		SELECT surah_number, ayah_number, ease, interval_days, repetitions, lapses, last_score, due_at
		FROM learn_ayah_reviews WHERE user_id = $1`, userID); err != nil {
		return nil, fmt.Errorf("all reviews: %w", err)
	}
	out := make(map[[2]int]domain.AyahReview, len(rows))
	for _, rv := range rows {
		out[[2]int{rv.SurahNumber, rv.AyahNumber}] = rv
	}
	return out, nil
}

func (r *learnRepository) SectionChallenges(userID string) (map[int]domain.SectionChallenge, error) {
	rows := []domain.SectionChallenge{}
	if err := r.db.Select(&rows, `SELECT course_id, best_score, passed_at IS NOT NULL AS passed
		FROM learn_section_challenges WHERE user_id = $1`, userID); err != nil {
		return nil, fmt.Errorf("section challenges: %w", err)
	}
	out := make(map[int]domain.SectionChallenge, len(rows))
	for _, c := range rows {
		out[c.CourseID] = c
	}
	return out, nil
}

func (r *learnRepository) SaveChallenge(userID string, courseID int, score float64, passed bool) error {
	_, err := r.db.Exec(`
		INSERT INTO learn_section_challenges (user_id, course_id, best_score, attempts, passed_at)
		VALUES ($1, $2, $3, 1, CASE WHEN $4 THEN NOW() END)
		ON CONFLICT (user_id, course_id) DO UPDATE SET
			best_score = GREATEST(learn_section_challenges.best_score, EXCLUDED.best_score),
			attempts = learn_section_challenges.attempts + 1,
			passed_at = COALESCE(learn_section_challenges.passed_at, EXCLUDED.passed_at)`,
		userID, courseID, score, passed)
	if err != nil {
		return fmt.Errorf("save challenge: %w", err)
	}
	return nil
}

// Mistakes: ayahs whose latest attempt still wasn't perfect, ranked by the
// words missed on them over the last 60 days.
func (r *learnRepository) Mistakes(userID string, limit int) ([]domain.MistakeAyah, error) {
	out := []domain.MistakeAyah{}
	err := r.db.Select(&out, `
		WITH latest AS (
			SELECT DISTINCT ON (surah_number, ayah_number) surah_number, ayah_number, score
			FROM learn_attempts WHERE user_id = $1
			ORDER BY surah_number, ayah_number, created_at DESC
		), missed AS (
			SELECT a.surah_number, a.ayah_number,
			       SUM((SELECT COUNT(*) FROM jsonb_array_elements(a.word_results) w
			            WHERE w->>'status' IN ('wrong', 'missing')))::int AS misses
			FROM learn_attempts a
			WHERE a.user_id = $1 AND a.created_at > NOW() - INTERVAL '60 days'
			GROUP BY a.surah_number, a.ayah_number
		)
		SELECT m.surah_number, m.ayah_number, m.misses,
		       COALESCE(s.name_ar, '') AS surah_name_ar, COALESCE(s.name_en, '') AS surah_name_en
		FROM missed m
		JOIN latest l ON l.surah_number = m.surah_number AND l.ayah_number = m.ayah_number
		LEFT JOIN surahs s ON s.number = m.surah_number
		WHERE m.misses > 0 AND l.score < 1
		ORDER BY m.misses DESC, m.surah_number, m.ayah_number
		LIMIT $2`, userID, limit)
	if err != nil {
		return nil, fmt.Errorf("mistakes: %w", err)
	}
	return out, nil
}
