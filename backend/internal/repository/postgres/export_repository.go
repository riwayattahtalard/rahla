package postgres

import (
	"encoding/json"
	"fmt"

	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/jmoiron/sqlx"
)

type exportRepository struct {
	db *sqlx.DB
}

func NewExportRepository(db *sqlx.DB) domain.ExportRepository {
	return &exportRepository{db: db}
}

// exportQueries: one query per dataset, all filtered on the user ($1). Table
// names are fixed here (never user input). Keep this list in sync with new
// user tables: TestExportCoversUserTables fails otherwise.
var exportQueries = map[string]string{
	"profile": `SELECT id, email, email_verified_at, full_name, avatar_url, provider, city, country, journey_public, created_at, updated_at
		FROM users WHERE id = $1`,
	"activity": `SELECT * FROM user_activity_logs WHERE user_id = $1 ORDER BY created_at`,
	// Replay keys of the app's outbox (which request, when), kept 14 days.
	"replayed_requests": `SELECT key, path, created_at FROM idempotency_keys WHERE user_id = $1 ORDER BY created_at`,
	// Signed-in devices, without the token hashes.
	"devices": `SELECT device_name, created_at, last_used_at, expires_at, revoked_at
		FROM auth_sessions WHERE user_id = $1 ORDER BY created_at`,
	"badges":               `SELECT * FROM user_badges WHERE user_id = $1`,
	"bookmarks":            `SELECT * FROM user_bookmarks WHERE user_id = $1`,
	"ayah_notes":           `SELECT * FROM ayah_notes WHERE user_id = $1`,
	"quran_progress":       `SELECT * FROM user_quran_progress WHERE user_id = $1`,
	"daily_stats":          `SELECT * FROM user_daily_stats WHERE user_id = $1`,
	"azkar_favorites":      `SELECT * FROM user_favorites WHERE user_id = $1`,
	"azkar_streak":         `SELECT * FROM user_streaks WHERE user_id = $1`,
	"goals":                `SELECT * FROM user_goals WHERE user_id = $1`,
	"habits":               `SELECT * FROM habits WHERE user_id = $1`,
	"habit_logs":           `SELECT * FROM habit_logs WHERE user_id = $1`,
	"garden":               `SELECT * FROM garden_state WHERE user_id = $1`,
	"pulses":               `SELECT * FROM active_pulses WHERE user_id = $1`,
	"tafsir_insights":      `SELECT * FROM tafsir_insights WHERE user_id = $1`,
	"tajweed_analyses":     `SELECT * FROM tajweed_analyses WHERE user_id = $1`,
	"circles_owned":        `SELECT id, name, description, invite_code, created_at FROM circles WHERE owner_id = $1`,
	"circle_memberships":   `SELECT * FROM circle_members WHERE user_id = $1`,
	"circle_activities":    `SELECT * FROM circle_activities WHERE user_id = $1`,
	"circle_reflections":   `SELECT * FROM circle_reflections WHERE user_id = $1`,
	"circle_assignments":   `SELECT * FROM circle_assignments WHERE assigned_by = $1`,
	"alphabet_progress":    `SELECT * FROM user_exercise_progress WHERE user_id = $1`,
	"alphabet_lessons":     `SELECT * FROM user_lesson_status WHERE user_id = $1`,
	"learn_progress":       `SELECT * FROM learn_lesson_progress WHERE user_id = $1`,
	"learn_attempts":       `SELECT * FROM learn_attempts WHERE user_id = $1 ORDER BY created_at`,
	"learn_reviews":        `SELECT * FROM learn_ayah_reviews WHERE user_id = $1`,
	"learn_challenges":     `SELECT * FROM learn_section_challenges WHERE user_id = $1`,
	"khatm_plans":          `SELECT * FROM khatm_plans WHERE user_id = $1`,
	"khatm_days":           `SELECT d.* FROM khatm_days d JOIN khatm_plans p ON p.id = d.plan_id WHERE p.user_id = $1`,
	"circle_khatms":        `SELECT * FROM circle_khatms WHERE created_by = $1`,
	"circle_khatm_parts":   `SELECT * FROM circle_khatm_parts WHERE user_id = $1`,
	"progress":             `SELECT * FROM user_progress WHERE user_id = $1`,
	"xp_daily":             `SELECT * FROM xp_daily WHERE user_id = $1 ORDER BY day`,
	"daily_counters":       `SELECT * FROM daily_counters WHERE user_id = $1 ORDER BY day`,
	"streak_frozen_days":   `SELECT * FROM streak_frozen_days WHERE user_id = $1`,
	"quest_claims":         `SELECT * FROM quest_claims WHERE user_id = $1`,
	"kids":                 `SELECT id, name, avatar, created_at FROM kid_profiles WHERE parent_id = $1`,
	"kids_progress":        `SELECT p.* FROM kid_lesson_progress p JOIN kid_profiles k ON k.id = p.kid_id WHERE k.parent_id = $1`,
	"crash_reports_linked": `SELECT * FROM crash_report_users WHERE user_id = $1`,
}

func (r *exportRepository) UserData(userID string) (map[string]json.RawMessage, error) {
	out := make(map[string]json.RawMessage, len(exportQueries))
	for name, q := range exportQueries {
		var raw []byte
		if err := r.db.Get(&raw, `SELECT COALESCE(json_agg(t), '[]'::json) FROM (`+q+`) t`, userID); err != nil {
			return nil, fmt.Errorf("export %s: %w", name, err)
		}
		out[name] = raw
	}
	return out, nil
}
