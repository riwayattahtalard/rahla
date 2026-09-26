package postgres

import (
	"encoding/json"
	"fmt"

	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/jmoiron/sqlx"
)

type crashRepository struct {
	db *sqlx.DB
}

func NewCrashRepository(db *sqlx.DB) domain.CrashRepository {
	return &crashRepository{db: db}
}

// Record inserts a new crash group or bumps an existing one (re-opening it
// if it had been marked resolved: the bug came back).
func (r *crashRepository) Record(c *domain.CrashReport, fp string, userID string) error {
	ctx := c.Context
	if ctx == "" || !json.Valid([]byte(ctx)) {
		ctx = "{}"
	}
	tx, err := r.db.Beginx()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	var id int
	err = tx.QueryRow(`
		INSERT INTO crash_reports (fingerprint, message, stack, platform, app_version, is_fatal, context)
		VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)
		ON CONFLICT (fingerprint) DO UPDATE SET
			occurrences = crash_reports.occurrences + 1,
			last_seen = NOW(),
			app_version = EXCLUDED.app_version,
			is_fatal = crash_reports.is_fatal OR EXCLUDED.is_fatal,
			context = EXCLUDED.context,
			resolved_at = NULL
		RETURNING id`, fp, c.Message, c.Stack, c.Platform, c.AppVersion, c.IsFatal, ctx).Scan(&id)
	if err != nil {
		return fmt.Errorf("record crash: %w", err)
	}
	if userID != "" {
		res, err := tx.Exec(`INSERT INTO crash_report_users (crash_id, user_id) VALUES ($1, $2::uuid) ON CONFLICT DO NOTHING`, id, userID)
		if err == nil {
			if n, _ := res.RowsAffected(); n == 1 {
				_, err = tx.Exec(`UPDATE crash_reports SET affected_users = affected_users + 1 WHERE id = $1`, id)
			}
		}
		if err != nil {
			return fmt.Errorf("record crash user: %w", err)
		}
	}
	return tx.Commit()
}

func (r *crashRepository) List(includeResolved bool, limit int) ([]domain.CrashReport, error) {
	out := []domain.CrashReport{}
	err := r.db.Select(&out, `
		SELECT id, message, stack, platform, app_version, is_fatal, context::text AS context,
		       occurrences, affected_users, first_seen, last_seen, resolved_at
		FROM crash_reports
		WHERE $1 OR resolved_at IS NULL
		ORDER BY resolved_at NULLS FIRST, last_seen DESC
		LIMIT $2`, includeResolved, limit)
	return out, err
}

func (r *crashRepository) Resolve(id int) error {
	return expectOne("crash")(r.db.Exec(`UPDATE crash_reports SET resolved_at = NOW() WHERE id = $1`, id))
}
