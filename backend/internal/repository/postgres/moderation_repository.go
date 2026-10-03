package postgres

import (
	"database/sql"
	"fmt"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/jmoiron/sqlx"
	"github.com/lib/pq"
)

type moderationRepository struct {
	db *sqlx.DB
}

func NewModerationRepository(db *sqlx.DB) domain.ModerationRepository {
	return &moderationRepository{db: db}
}

func (r *moderationRepository) ReflectionOwner(reflectionID string) (string, string, error) {
	var row struct {
		CircleID string `db:"circle_id"`
		UserID   string `db:"user_id"`
	}
	err := r.db.Get(&row, `SELECT circle_id, user_id FROM circle_reflections WHERE id::text = $1`, reflectionID)
	if err == sql.ErrNoRows {
		return "", "", apperror.NotFound("reflection not found")
	}
	if err != nil {
		return "", "", fmt.Errorf("reflection owner: %w", err)
	}
	return row.CircleID, row.UserID, nil
}

// ReportReflection records the report; reporting the same reflection twice
// refreshes the reason and reopens it.
func (r *moderationRepository) ReportReflection(reflectionID, reporterID, reason string) error {
	_, err := r.db.Exec(`
		INSERT INTO circle_reflection_reports (reflection_id, reporter_id, reason) VALUES ($1, $2, $3)
		ON CONFLICT (reflection_id, reporter_id) DO UPDATE
		SET reason = EXCLUDED.reason, created_at = now(), resolved_at = NULL`, reflectionID, reporterID, reason)
	return err
}

func (r *moderationRepository) DeleteReflection(reflectionID string) error {
	_, err := r.db.Exec(`DELETE FROM circle_reflections WHERE id::text = $1`, reflectionID)
	return err
}

func (r *moderationRepository) Block(blockerID, blockedID string) error {
	_, err := r.db.Exec(`INSERT INTO user_blocks (blocker_id, blocked_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`, blockerID, blockedID)
	if pqErr, ok := err.(*pq.Error); ok && (pqErr.Code == "23503" || pqErr.Code == "22P02") {
		return apperror.NotFound("user not found")
	}
	return err
}

func (r *moderationRepository) Unblock(blockerID, blockedID string) error {
	_, err := r.db.Exec(`DELETE FROM user_blocks WHERE blocker_id = $1 AND blocked_id::text = $2`, blockerID, blockedID)
	return err
}

func (r *moderationRepository) ListBlocked(blockerID string) ([]domain.BlockedUser, error) {
	list := []domain.BlockedUser{}
	err := r.db.Select(&list, `
		SELECT b.blocked_id AS user_id, COALESCE(u.full_name, '') AS full_name, b.created_at AS blocked_at
		FROM user_blocks b JOIN users u ON u.id = b.blocked_id
		WHERE b.blocker_id = $1 ORDER BY b.created_at DESC`, blockerID)
	return list, err
}

// OpenReports lists reflections with unresolved reports, most reported first.
func (r *moderationRepository) OpenReports(limit int) ([]domain.ReportedReflection, error) {
	type row struct {
		domain.ReportedReflection
		Reasons pq.StringArray `db:"reasons"`
	}
	var rows []row
	if err := r.db.Select(&rows, `
		SELECT cr.id AS reflection_id, COALESCE(cr.content, '') AS content, cr.circle_id,
		       COALESCE(c.name, '') AS circle_name, cr.user_id AS author_id,
		       COALESCE(u.full_name, '') AS author_name, u.email AS author_email,
		       count(*) AS reports, array_agg(rr.reason ORDER BY rr.created_at) AS reasons,
		       min(rr.created_at) AS first_at, cr.created_at AS posted_at
		FROM circle_reflection_reports rr
		JOIN circle_reflections cr ON cr.id = rr.reflection_id
		JOIN users u ON u.id = cr.user_id
		LEFT JOIN circles c ON c.id = cr.circle_id
		WHERE rr.resolved_at IS NULL
		GROUP BY cr.id, c.name, u.full_name, u.email
		ORDER BY count(*) DESC, min(rr.created_at)
		LIMIT $1`, limit); err != nil {
		return nil, err
	}
	out := make([]domain.ReportedReflection, len(rows))
	for i, r := range rows {
		out[i] = r.ReportedReflection
		out[i].Reasons = []string(r.Reasons)
	}
	return out, nil
}

func (r *moderationRepository) ResolveReports(reflectionID string) error {
	_, err := r.db.Exec(`UPDATE circle_reflection_reports SET resolved_at = now()
		WHERE reflection_id::text = $1 AND resolved_at IS NULL`, reflectionID)
	return err
}
