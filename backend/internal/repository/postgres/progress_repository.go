package postgres

import (
	"fmt"

	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/jmoiron/sqlx"
)

type progressRepository struct {
	db *sqlx.DB
}

func NewProgressRepository(db *sqlx.DB) domain.ProgressRepository {
	return &progressRepository{db: db}
}

const progressColumns = `user_id, daily_goal, goal_set, timezone, total_xp, current_streak, longest_streak,
	last_goal_day, freezes, league_tier, league_week, league_change`

const dayFormat = "2006-01-02"

func (r *progressRepository) Get(userID string) (*domain.UserProgress, error) {
	if _, err := r.db.Exec(`INSERT INTO user_progress (user_id) VALUES ($1) ON CONFLICT DO NOTHING`, userID); err != nil {
		return nil, fmt.Errorf("init progress: %w", err)
	}
	var p domain.UserProgress
	if err := r.db.Get(&p, `SELECT `+progressColumns+` FROM user_progress WHERE user_id = $1`, userID); err != nil {
		return nil, fmt.Errorf("get progress: %w", err)
	}
	return &p, nil
}

func (r *progressRepository) Award(userID string, apply func(p *domain.UserProgress, read domain.DayXPReader) (domain.AwardPlan, error)) (*domain.UserProgress, error) {
	tx, err := r.db.Beginx()
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()

	if _, err := tx.Exec(`INSERT INTO user_progress (user_id) VALUES ($1) ON CONFLICT DO NOTHING`, userID); err != nil {
		return nil, fmt.Errorf("init progress: %w", err)
	}
	var p domain.UserProgress
	if err := tx.Get(&p, `SELECT `+progressColumns+` FROM user_progress WHERE user_id = $1 FOR UPDATE`, userID); err != nil {
		return nil, fmt.Errorf("lock progress: %w", err)
	}

	read := func(day domain.Day, source string) (int, error) {
		var xp int
		err := tx.Get(&xp, `SELECT COALESCE(SUM(xp), 0) FROM xp_daily
			WHERE user_id = $1 AND day = $2 AND ($3 = '' OR source = $3)`, userID, day.Format(dayFormat), source)
		return xp, err
	}
	plan, err := apply(&p, read)
	if err != nil {
		return nil, err
	}
	day := plan.Day.Format(dayFormat)

	if plan.XP > 0 {
		if _, err := tx.Exec(`INSERT INTO xp_daily (user_id, day, source, xp) VALUES ($1, $2, $3, $4)
			ON CONFLICT (user_id, day, source) DO UPDATE SET xp = xp_daily.xp + EXCLUDED.xp`,
			userID, day, plan.Source, plan.XP); err != nil {
			return nil, fmt.Errorf("add xp: %w", err)
		}
	}
	for counter, v := range plan.Counters {
		if v == 0 {
			continue
		}
		if _, err := tx.Exec(`INSERT INTO daily_counters (user_id, day, counter, value) VALUES ($1, $2, $3, $4)
			ON CONFLICT (user_id, day, counter) DO UPDATE SET value = daily_counters.value + EXCLUDED.value`,
			userID, day, counter, v); err != nil {
			return nil, fmt.Errorf("add counter: %w", err)
		}
	}
	for _, f := range plan.Frozen {
		if _, err := tx.Exec(`INSERT INTO streak_frozen_days (user_id, day) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
			userID, f.Format(dayFormat)); err != nil {
			return nil, fmt.Errorf("freeze day: %w", err)
		}
	}
	if _, err := tx.Exec(`UPDATE user_progress SET total_xp = $2, current_streak = $3, longest_streak = $4,
		last_goal_day = $5, freezes = $6, updated_at = NOW() WHERE user_id = $1`,
		userID, p.TotalXP, p.CurrentStreak, p.LongestStreak, p.LastGoalDay, p.Freezes); err != nil {
		return nil, fmt.Errorf("save progress: %w", err)
	}
	if err := tx.Commit(); err != nil {
		return nil, err
	}
	return &p, nil
}

func (r *progressRepository) SaveSettings(userID string, dailyGoal *int, timezone *string) error {
	if _, err := r.Get(userID); err != nil {
		return err
	}
	_, err := r.db.Exec(`UPDATE user_progress SET
		daily_goal = COALESCE($2, daily_goal),
		goal_set = goal_set OR $2::int IS NOT NULL,
		timezone = COALESCE($3, timezone),
		updated_at = NOW()
		WHERE user_id = $1`, userID, dailyGoal, timezone)
	return err
}

func (r *progressRepository) SaveLeague(userID string, tier int, week domain.Day, change int) error {
	_, err := r.db.Exec(`UPDATE user_progress SET league_tier = $2, league_week = $3, league_change = $4 WHERE user_id = $1`,
		userID, tier, week.Format(dayFormat), change)
	return err
}

func (r *progressRepository) DayXP(userID string, from, to domain.Day) (map[string]int, error) {
	var rows []struct {
		Day string `db:"day"`
		XP  int    `db:"xp"`
	}
	if err := r.db.Select(&rows, `SELECT TO_CHAR(day, 'YYYY-MM-DD') AS day, SUM(xp) AS xp FROM xp_daily
		WHERE user_id = $1 AND day BETWEEN $2 AND $3 GROUP BY day`, userID, from.Format(dayFormat), to.Format(dayFormat)); err != nil {
		return nil, err
	}
	out := make(map[string]int, len(rows))
	for _, row := range rows {
		out[row.Day] = row.XP
	}
	return out, nil
}

func (r *progressRepository) Counters(userID string, day domain.Day) (map[string]int, error) {
	var rows []struct {
		Counter string `db:"counter"`
		Value   int    `db:"value"`
	}
	if err := r.db.Select(&rows, `SELECT counter, value FROM daily_counters WHERE user_id = $1 AND day = $2`,
		userID, day.Format(dayFormat)); err != nil {
		return nil, err
	}
	out := make(map[string]int, len(rows))
	for _, row := range rows {
		out[row.Counter] = row.Value
	}
	return out, nil
}

func (r *progressRepository) FrozenDays(userID string, from, to domain.Day) (map[string]bool, error) {
	var days []string
	if err := r.db.Select(&days, `SELECT TO_CHAR(day, 'YYYY-MM-DD') FROM streak_frozen_days
		WHERE user_id = $1 AND day BETWEEN $2 AND $3`, userID, from.Format(dayFormat), to.Format(dayFormat)); err != nil {
		return nil, err
	}
	out := make(map[string]bool, len(days))
	for _, d := range days {
		out[d] = true
	}
	return out, nil
}

func (r *progressRepository) ClaimedQuests(userID string, day domain.Day) (map[string]bool, error) {
	var keys []string
	if err := r.db.Select(&keys, `SELECT quest_key FROM quest_claims WHERE user_id = $1 AND day = $2`,
		userID, day.Format(dayFormat)); err != nil {
		return nil, err
	}
	out := make(map[string]bool, len(keys))
	for _, k := range keys {
		out[k] = true
	}
	return out, nil
}

func (r *progressRepository) ClaimQuest(userID string, day domain.Day, key string) (bool, error) {
	res, err := r.db.Exec(`INSERT INTO quest_claims (user_id, day, quest_key) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
		userID, day.Format(dayFormat), key)
	if err != nil {
		return false, err
	}
	n, err := res.RowsAffected()
	return n == 1, err
}

// CircleLeagues: for each circle of the user, its members' XP and goal days this week.
func (r *progressRepository) CircleLeagues(userID string, week domain.Day) ([]domain.CircleLeague, error) {
	var circles []domain.CircleLeague
	if err := r.db.Select(&circles, `SELECT c.id::text AS circle_id, c.name FROM circles c
		JOIN circle_members m ON m.circle_id = c.id WHERE m.user_id = $1 ORDER BY c.name`, userID); err != nil {
		return nil, err
	}
	from, to := week.Format(dayFormat), week.AddDate(0, 0, 6).Format(dayFormat)
	for i := range circles {
		members := []domain.LeagueMember{}
		if err := r.db.Select(&members, `
			SELECT u.id::text AS user_id, u.full_name AS name,
			       COALESCE(p.league_tier, 0) AS tier,
			       COALESCE((SELECT SUM(x.xp) FROM xp_daily x WHERE x.user_id = u.id AND x.day BETWEEN $2 AND $3), 0) AS week_xp,
			       (SELECT COUNT(*) FROM (SELECT x.day FROM xp_daily x WHERE x.user_id = u.id AND x.day BETWEEN $2 AND $3
			            GROUP BY x.day HAVING SUM(x.xp) >= COALESCE(p.daily_goal, 20)) met) AS days_met
			FROM circle_members m
			JOIN users u ON u.id = m.user_id
			LEFT JOIN user_progress p ON p.user_id = u.id
			WHERE m.circle_id = $1::uuid
			ORDER BY week_xp DESC, u.full_name`, circles[i].CircleID, from, to); err != nil {
			return nil, err
		}
		circles[i].Members = members
	}
	return circles, nil
}
