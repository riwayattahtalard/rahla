package postgres

import (
	"database/sql"
	"fmt"
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/jmoiron/sqlx"
	"github.com/lib/pq"
)

type assignmentRepository struct {
	db *sqlx.DB
}

// ClassProgress: members (not the owner) with their Path state. Members who
// never opened the Path simply show zeros.
func (r *assignmentRepository) ClassProgress(circleID string, now time.Time) ([]domain.StudentProgress, error) {
	out := []domain.StudentProgress{}
	err := r.db.Select(&out, `
		SELECT u.id::text AS user_id, u.full_name AS name,
		       (SELECT COUNT(*) FROM learn_lesson_progress lp WHERE lp.user_id = u.id AND lp.completed_at IS NOT NULL)::int AS mastered,
		       (SELECT c.title FROM learn_lesson_progress lp
		            JOIN learn_lessons l ON l.id = lp.lesson_id JOIN learn_courses c ON c.id = l.course_id
		            WHERE lp.user_id = u.id ORDER BY c.order_index DESC, c.id DESC LIMIT 1) AS section,
		       (SELECT COUNT(*) FROM learn_ayah_reviews rv WHERE rv.user_id = u.id AND rv.due_at <= $2)::int AS due_reviews,
		       COALESCE((SELECT SUM(x.xp) FROM xp_daily x WHERE x.user_id = u.id AND x.day > ($2::date - 7)), 0)::int AS week_xp,
		       COALESCE(p.league_tier, 0) AS league_tier,
		       (SELECT MAX(a.created_at) FROM user_activity_logs a WHERE a.user_id = u.id) AS last_active,
		       COALESCE(p.current_streak, 0) AS current_streak, p.last_goal_day,
		       COALESCE(p.freezes, 0) AS freezes, COALESCE(p.timezone, 'UTC') AS timezone
		FROM circle_members m
		JOIN circles ci ON ci.id = m.circle_id
		JOIN users u ON u.id = m.user_id
		LEFT JOIN user_progress p ON p.user_id = u.id
		WHERE m.circle_id = $1::uuid AND u.id <> ci.owner_id
		ORDER BY mastered DESC, u.full_name`, circleID, now)
	if err != nil {
		return nil, fmt.Errorf("class progress: %w", err)
	}
	return out, nil
}

func NewAssignmentRepository(db *sqlx.DB) domain.AssignmentRepository {
	return &assignmentRepository{db: db}
}

// Students of a circle: its members except the owner, who is the teacher.
const circleMembersCTE = `
	WITH members AS (
		SELECT user_id FROM circle_members
		WHERE circle_id = $1::uuid
		  AND user_id <> (SELECT owner_id FROM circles WHERE id = $1::uuid)
	)`

const assignmentCols = `
	a.id, a.circle_id, a.lesson_id, l.title AS lesson_title, l.surah_number, l.ayah_start, l.ayah_end,
	COALESCE(s.name_en, '') AS surah_name_en, COALESCE(s.name_ar, '') AS surah_name_ar,
	a.due_date, a.note, a.created_at`

func (r *assignmentRepository) List(circleID, userID string) ([]domain.CircleAssignment, error) {
	out := []domain.CircleAssignment{}
	err := r.db.Select(&out, circleMembersCTE+`
		SELECT `+assignmentCols+`,
		       (SELECT COUNT(*) FROM learn_lesson_progress p JOIN members m ON m.user_id = p.user_id
		         WHERE p.lesson_id = a.lesson_id AND p.completed_at IS NOT NULL) AS members_done,
		       (SELECT COUNT(*) FROM members) AS members_total,
		       COALESCE(mine.best_score, 0) AS my_best_score,
		       mine.completed_at AS my_completed_at
		FROM circle_assignments a
		JOIN learn_lessons l ON l.id = a.lesson_id
		LEFT JOIN surahs s ON s.number = l.surah_number
		LEFT JOIN learn_lesson_progress mine ON mine.lesson_id = a.lesson_id AND mine.user_id = $2::uuid
		WHERE a.circle_id = $1::uuid
		ORDER BY a.due_date NULLS LAST, a.created_at DESC`, circleID, userID)
	if err != nil {
		return nil, fmt.Errorf("list assignments: %w", err)
	}
	return out, nil
}

func (r *assignmentRepository) Get(circleID string, id int) (*domain.CircleAssignment, error) {
	var a domain.CircleAssignment
	err := r.db.Get(&a, `SELECT `+assignmentCols+`
		FROM circle_assignments a
		JOIN learn_lessons l ON l.id = a.lesson_id
		LEFT JOIN surahs s ON s.number = l.surah_number
		WHERE a.circle_id = $1::uuid AND a.id = $2`, circleID, id)
	if err == sql.ErrNoRows {
		return nil, apperror.NotFound("assignment not found")
	}
	if err != nil {
		return nil, fmt.Errorf("get assignment: %w", err)
	}
	return &a, nil
}

func (r *assignmentRepository) Create(a *domain.CircleAssignment, by string) error {
	err := r.db.QueryRow(`
		INSERT INTO circle_assignments (circle_id, lesson_id, assigned_by, due_date, note)
		VALUES ($1::uuid, $2, $3::uuid, $4, $5)
		ON CONFLICT (circle_id, lesson_id) DO UPDATE SET due_date = EXCLUDED.due_date, note = EXCLUDED.note
		RETURNING id, created_at`, a.CircleID, a.LessonID, by, a.DueDate, a.Note).Scan(&a.ID, &a.CreatedAt)
	if pqErr, ok := err.(*pq.Error); ok && pqErr.Code == "23503" {
		return apperror.Validation("lesson does not exist")
	}
	return err
}

func (r *assignmentRepository) Delete(circleID string, id int) error {
	return expectOne("assignment")(r.db.Exec(`DELETE FROM circle_assignments WHERE circle_id = $1::uuid AND id = $2`, circleID, id))
}

func (r *assignmentRepository) Report(circleID string, lessonID int) ([]domain.MemberReport, error) {
	rows, err := r.db.Query(circleMembersCTE+`
		SELECT u.id, COALESCE(u.full_name, ''), COALESCE(p.best_score, 0), COALESCE(p.attempts, 0),
		       COALESCE(p.modes_done, '{}'), p.completed_at,
		       (SELECT MAX(created_at) FROM learn_attempts la WHERE la.user_id = u.id AND la.lesson_id = $2) AS last_attempt_at,
		       COALESCE((
		         SELECT array_agg(word ORDER BY n DESC) FROM (
		           SELECT w->>'word' AS word, COUNT(*) AS n
		           FROM learn_attempts la
		           CROSS JOIN LATERAL jsonb_array_elements(
		             CASE WHEN jsonb_typeof(la.word_results) = 'array' THEN la.word_results ELSE '[]'::jsonb END) w
		           WHERE la.user_id = u.id AND la.lesson_id = $2 AND w->>'status' IN ('wrong', 'missing')
		           GROUP BY 1 ORDER BY 2 DESC LIMIT 5) top
		       ), '{}') AS missed
		FROM members m
		JOIN users u ON u.id = m.user_id
		LEFT JOIN learn_lesson_progress p ON p.user_id = u.id AND p.lesson_id = $2
		ORDER BY p.completed_at NULLS LAST, COALESCE(p.best_score, 0) DESC, u.full_name`, circleID, lessonID)
	if err != nil {
		return nil, fmt.Errorf("assignment report: %w", err)
	}
	defer rows.Close()
	out := []domain.MemberReport{}
	for rows.Next() {
		var m domain.MemberReport
		var modes, missed pq.StringArray
		var done, last sql.NullTime
		if err := rows.Scan(&m.UserID, &m.FullName, &m.BestScore, &m.Attempts, &modes, &done, &last, &missed); err != nil {
			return nil, err
		}
		m.ModesDone, m.MissedWords = []string(modes), []string(missed)
		if done.Valid {
			t := done.Time
			m.CompletedAt = &t
		}
		if last.Valid {
			t := last.Time
			m.LastAttempt = &t
		}
		out = append(out, m)
	}
	return out, rows.Err()
}
