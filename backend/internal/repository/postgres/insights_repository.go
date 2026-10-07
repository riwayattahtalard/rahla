package postgres

import (
	"fmt"
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/jmoiron/sqlx"
)

type insightsRepository struct {
	db *sqlx.DB
}

func NewInsightsRepository(db *sqlx.DB) domain.InsightsRepository {
	return &insightsRepository{db: db}
}

func (r *insightsRepository) Insights(now time.Time) (*domain.Insights, error) {
	in := &domain.Insights{GeneratedAt: now}
	today := now.UTC().Format(dayFormat)
	weekAgo := now.UTC().AddDate(0, 0, -6).Format(dayFormat)

	steps := []struct {
		name string
		run  func() error
	}{
		{"engagement", func() error {
			return r.db.Get(&in.Engagement, `
				SELECT
				  (SELECT COUNT(DISTINCT user_id) FROM xp_daily) AS learners,
				  (SELECT COUNT(DISTINCT user_id) FROM xp_daily WHERE day = $1) AS active_today,
				  (SELECT COUNT(DISTINCT user_id) FROM xp_daily WHERE day >= $2) AS active_7d,
				  (SELECT COUNT(*) FROM (SELECT x.user_id FROM xp_daily x
				       JOIN user_progress p ON p.user_id = x.user_id
				       WHERE x.day = $1 GROUP BY x.user_id, p.daily_goal HAVING SUM(x.xp) >= p.daily_goal) g) AS goal_met_today,
				  COALESCE((SELECT AVG(current_streak)::float8 FROM user_progress WHERE current_streak > 0), 0) AS avg_streak,
				  (SELECT COUNT(*) FROM quest_claims WHERE day >= $2) AS quests_claimed_7d`, today, weekAgo)
		}},
		{"retention", func() error {
			in.Retention.Cohorts = []domain.RetentionCohort{}
			// Active on a day: any recorded activity or XP that day.
			return r.db.Select(&in.Retention.Cohorts, `
				WITH cohort AS (
				  SELECT id, created_at::date AS d0, date_trunc('week', created_at)::date AS week
				  FROM users WHERE created_at >= date_trunc('week', $1::date) - INTERVAL '9 weeks'
				),
				active AS (
				  SELECT user_id, created_at::date AS d FROM user_activity_logs WHERE user_id IN (SELECT id FROM cohort)
				  UNION
				  SELECT user_id, day AS d FROM xp_daily WHERE user_id IN (SELECT id FROM cohort)
				)
				SELECT TO_CHAR(c.week, 'YYYY-MM-DD') AS week, COUNT(*)::int AS signups,
				  COUNT(*) FILTER (WHERE c.d0 + 1 < $1::date)::int AS d1_eligible,
				  COUNT(*) FILTER (WHERE c.d0 + 1 < $1::date AND EXISTS (SELECT 1 FROM active a WHERE a.user_id = c.id AND a.d = c.d0 + 1))::int AS d1,
				  COUNT(*) FILTER (WHERE c.d0 + 7 < $1::date)::int AS d7_eligible,
				  COUNT(*) FILTER (WHERE c.d0 + 7 < $1::date AND EXISTS (SELECT 1 FROM active a WHERE a.user_id = c.id AND a.d = c.d0 + 7))::int AS d7,
				  COUNT(*) FILTER (WHERE c.d0 + 30 < $1::date)::int AS d30_eligible,
				  COUNT(*) FILTER (WHERE c.d0 + 30 < $1::date AND EXISTS (SELECT 1 FROM active a WHERE a.user_id = c.id AND a.d = c.d0 + 30))::int AS d30
				FROM cohort c GROUP BY c.week ORDER BY c.week`, today)
		}},
		{"xp by day", func() error {
			in.XPByDay = []domain.DayValue{}
			return r.db.Select(&in.XPByDay, `
				SELECT TO_CHAR(d, 'YYYY-MM-DD') AS day, COALESCE(SUM(x.xp), 0)::int AS value
				FROM generate_series($1::date - 13, $1::date, INTERVAL '1 day') d
				LEFT JOIN xp_daily x ON x.day = d::date
				GROUP BY d ORDER BY d`, today)
		}},
		{"streak bands", func() error {
			in.StreakBands = []domain.BandCount{}
			return r.db.Select(&in.StreakBands, `
				SELECT b.label, COUNT(p.user_id)::int AS count
				FROM (VALUES (1, '0', 0, 0), (2, '1-2', 1, 2), (3, '3-6', 3, 6), (4, '7-29', 7, 29), (5, '30+', 30, 1000000))
				     AS b(ord, label, lo, hi)
				LEFT JOIN user_progress p ON p.current_streak BETWEEN b.lo AND b.hi
				GROUP BY b.ord, b.label ORDER BY b.ord`)
		}},
		{"leagues", func() error {
			in.Leagues = []domain.BandCount{}
			return r.db.Select(&in.Leagues, `
				SELECT t.label, COUNT(p.user_id)::int AS count
				FROM (VALUES (0, 'seed'), (1, 'sprout'), (2, 'palm'), (3, 'lantern'), (4, 'crescent'), (5, 'star')) AS t(tier, label)
				LEFT JOIN user_progress p ON p.league_tier = t.tier
				GROUP BY t.tier, t.label ORDER BY t.tier`)
		}},
		{"goals", func() error {
			in.Goals = []domain.BandCount{}
			return r.db.Select(&in.Goals, `
				SELECT daily_goal::text || ' XP' AS label, COUNT(*)::int AS count
				FROM user_progress WHERE goal_set GROUP BY daily_goal ORDER BY daily_goal`)
		}},
		{"sections", func() error {
			in.Sections = []domain.SectionStat{}
			return r.db.Select(&in.Sections, `
				SELECT c.id AS course_id, c.title,
				       (SELECT COUNT(*) FROM learn_lessons l WHERE l.course_id = c.id)::int AS lessons,
				       (SELECT COUNT(DISTINCT p.user_id) FROM learn_lesson_progress p
				            JOIN learn_lessons l ON l.id = p.lesson_id WHERE l.course_id = c.id)::int AS started,
				       (SELECT COUNT(*) FROM (
				            SELECT p.user_id FROM learn_lesson_progress p JOIN learn_lessons l ON l.id = p.lesson_id
				            WHERE l.course_id = c.id AND p.completed_at IS NOT NULL
				            GROUP BY p.user_id
				            HAVING COUNT(*) = (SELECT COUNT(*) FROM learn_lessons l2 WHERE l2.course_id = c.id)) f)::int AS finished,
				       (SELECT COUNT(*) FROM learn_section_challenges s WHERE s.course_id = c.id AND s.passed_at IS NOT NULL)::int AS challenge_passed,
				       COALESCE((SELECT AVG(best_score)::float8 FROM learn_section_challenges s WHERE s.course_id = c.id), 0) AS avg_challenge_best
				FROM learn_courses c WHERE c.is_published
				ORDER BY c.order_index, c.id`)
		}},
		{"hardest lessons", func() error {
			in.Hardest = []domain.LessonStat{}
			// Lessons attempted by at least 3 learners, lowest average score first.
			return r.db.Select(&in.Hardest, `
				SELECT l.id AS lesson_id, l.title, c.title AS course_title,
				       COUNT(DISTINCT a.user_id)::int AS learners, COUNT(*)::int AS attempts,
				       AVG(a.score)::float8 AS avg_score,
				       (SELECT COUNT(*) FROM learn_lesson_progress p WHERE p.lesson_id = l.id AND p.completed_at IS NOT NULL)::int AS completions
				FROM learn_attempts a
				JOIN learn_lessons l ON l.id = a.lesson_id
				JOIN learn_courses c ON c.id = l.course_id
				GROUP BY l.id, l.title, c.title
				HAVING COUNT(DISTINCT a.user_id) >= 3
				ORDER BY avg_score ASC LIMIT 8`)
		}},
		{"kids", func() error {
			return r.db.Get(&in.Kids, `
				SELECT (SELECT COUNT(*) FROM kid_profiles)::int AS profiles,
				       (SELECT COUNT(DISTINCT parent_id) FROM kid_profiles)::int AS families,
				       (SELECT COUNT(*) FROM kid_lesson_progress WHERE updated_at >= NOW() - INTERVAL '7 days')::int AS lessons_done_7d,
				       COALESCE((SELECT AVG(stars)::float8 FROM kid_lesson_progress), 0) AS avg_stars`)
		}},
	}
	for _, s := range steps {
		if err := s.run(); err != nil {
			return nil, fmt.Errorf("insights %s: %w", s.name, err)
		}
	}
	return in, nil
}

func (r *insightsRepository) KidsLessonCounts() (map[string]int, error) {
	var rows []struct {
		Key   string `db:"lesson_key"`
		Count int    `db:"count"`
	}
	if err := r.db.Select(&rows, `SELECT lesson_key, COUNT(*)::int AS count FROM kid_lesson_progress GROUP BY lesson_key`); err != nil {
		return nil, err
	}
	out := make(map[string]int, len(rows))
	for _, row := range rows {
		out[row.Key] = row.Count
	}
	return out, nil
}
