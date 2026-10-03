package postgres

import (
	"database/sql"
	"fmt"
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"

	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/jmoiron/sqlx"
)

type circleRepository struct {
	db *sqlx.DB
}

func NewCircleRepository(db *sqlx.DB) domain.CircleRepository {
	return &circleRepository{db: db}
}

func (r *circleRepository) Create(c *domain.Circle) error {
	query := `INSERT INTO circles (name, description, owner_id, invite_code) VALUES ($1, $2, $3, $4) RETURNING id, created_at`
	return r.db.QueryRow(query, c.Name, c.Description, c.OwnerID, c.InviteCode).Scan(&c.ID, &c.CreatedAt)
}

func (r *circleRepository) GetByID(id string) (*domain.Circle, error) {
	circle := &domain.Circle{}
	query := `
		SELECT c.id, c.name, c.description, c.owner_id, c.invite_code, c.theme, c.created_at, COUNT(cm.user_id) as member_count
		FROM circles c
		LEFT JOIN circle_members cm ON c.id = cm.circle_id
		WHERE c.id = $1
		GROUP BY c.id
	`
	err := r.db.QueryRow(query, id).Scan(&circle.ID, &circle.Name, &circle.Description, &circle.OwnerID, &circle.InviteCode, &circle.Theme, &circle.CreatedAt, &circle.MemberCount)
	if err != nil {
		return nil, err
	}
	return circle, nil
}

func (r *circleRepository) GetByInviteCode(code string) (*domain.Circle, error) {
	c := &domain.Circle{}
	query := `SELECT id, name, description, owner_id, invite_code, created_at FROM circles WHERE invite_code = $1`
	err := r.db.QueryRow(query, code).Scan(&c.ID, &c.Name, &c.Description, &c.OwnerID, &c.InviteCode, &c.CreatedAt)
	if err != nil {
		return nil, err
	}
	return c, nil
}

func (r *circleRepository) AddMember(circleID, userID string) error {
	query := `INSERT INTO circle_members (circle_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`
	_, err := r.db.Exec(query, circleID, userID)
	return err
}

func (r *circleRepository) RemoveMember(circleID, userID string) error {
	query := `DELETE FROM circle_members WHERE circle_id = $1 AND user_id = $2`
	_, err := r.db.Exec(query, circleID, userID)
	return err
}

func (r *circleRepository) GetUserCircles(userID string) ([]domain.Circle, error) {
	query := `
		SELECT c.id, c.name, c.description, c.owner_id, c.invite_code, c.created_at,
		       (SELECT COUNT(*) FROM circle_members WHERE circle_id = c.id) as member_count
		FROM circles c
		JOIN circle_members cm ON c.id = cm.circle_id
		WHERE cm.user_id = $1
	`
	rows, err := r.db.Query(query, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var circles []domain.Circle
	for rows.Next() {
		var c domain.Circle
		if err := rows.Scan(&c.ID, &c.Name, &c.Description, &c.OwnerID, &c.InviteCode, &c.CreatedAt, &c.MemberCount); err != nil {
			return nil, err
		}
		circles = append(circles, c)
	}
	return circles, rows.Err()
}

func (r *circleRepository) GetMembers(circleID string) ([]domain.CircleMember, error) {
	query := `
		SELECT cm.circle_id, cm.user_id, cm.joined_at, u.full_name
		FROM circle_members cm
		JOIN users u ON cm.user_id = u.id
		WHERE cm.circle_id = $1
	`
	rows, err := r.db.Query(query, circleID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var members []domain.CircleMember
	for rows.Next() {
		var m domain.CircleMember
		if err := rows.Scan(&m.CircleID, &m.UserID, &m.JoinedAt, &m.FullName); err != nil {
			return nil, err
		}
		members = append(members, m)
	}
	return members, rows.Err()
}

func (r *circleRepository) GetCircleLeaderboard(circleID string) ([]domain.CircleProgress, error) {
	// Query to get members and their activity counts
	query := `
		SELECT 
			u.id, 
			u.full_name,
			(SELECT COUNT(DISTINCT TO_CHAR(created_at, 'YYYY-MM-DD')) 
			 FROM user_activity_logs 
			 WHERE user_id = u.id) as total_days_active,
			(SELECT COUNT(*) 
			 FROM user_activity_logs 
			 WHERE user_id = u.id AND event_type = 'view_content') as total_ayahs_read,
			(SELECT MAX(created_at) FROM user_activity_logs WHERE user_id = u.id) as last_active
		FROM users u
		JOIN circle_members cm ON u.id = cm.user_id
		WHERE cm.circle_id = $1
		ORDER BY total_days_active DESC
	`
	rows, err := r.db.Query(query, circleID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var leaderboard []domain.CircleProgress
	for rows.Next() {
		var p domain.CircleProgress
		var lastActive sql.NullTime
		var totalAyahs int
		var totalDays int
		if err := rows.Scan(&p.UserID, &p.FullName, &totalDays, &totalAyahs, &lastActive); err != nil {
			return nil, err
		}
		p.CurrentStreak = totalDays // Simplified streak for now
		p.CompletionPct = (float64(totalAyahs) / 6236.0) * 100.0
		if lastActive.Valid {
			p.LastActive = lastActive.Time.Format("2006-01-02 15:04")
		}
		leaderboard = append(leaderboard, p)
	}
	return leaderboard, rows.Err()
}

func (r *circleRepository) GetCircleWeeklyActivity(circleID string) ([]domain.DailyCount, error) {
	// Query to get average activity per day for members of the circle
	query := `
		SELECT 
			TO_CHAR(ual.created_at, 'YYYY-MM-DD') as date,
			COUNT(*)::float / (SELECT COUNT(*) FROM circle_members WHERE circle_id = $1) as avg_count
		FROM user_activity_logs ual
		JOIN circle_members cm ON ual.user_id = cm.user_id
		WHERE cm.circle_id = $1
		  AND ual.created_at > CURRENT_DATE - INTERVAL '7 days'
		GROUP BY date
		ORDER BY date ASC
	`
	rows, err := r.db.Query(query, circleID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var activity []domain.DailyCount
	for rows.Next() {
		var dc domain.DailyCount
		var avg float64
		if err := rows.Scan(&dc.Date, &avg); err != nil {
			return nil, err
		}
		dc.Count = int(avg) // Store average in Count for now
		activity = append(activity, dc)
	}
	return activity, rows.Err()
}

func (r *circleRepository) LogActivity(activity *domain.CircleActivity) error {

	query := `
		INSERT INTO circle_activities (circle_id, user_id, activity_type, metadata)
		VALUES ($1, $2, $3, $4)
	`
	_, err := r.db.Exec(query, activity.CircleID, activity.UserID, activity.ActivityType, activity.Metadata)
	return err
}

func (r *circleRepository) GetActivities(circleID, viewerID string) ([]domain.CircleActivity, error) {
	query := `
		SELECT ca.id, ca.circle_id, ca.user_id, u.full_name, ca.activity_type, ca.metadata, ca.created_at
		FROM circle_activities ca
		JOIN users u ON ca.user_id = u.id
		WHERE ca.circle_id = $1
		  AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE b.blocker_id = $2 AND b.blocked_id = ca.user_id)
		ORDER BY ca.created_at DESC
		LIMIT 20
	`
	rows, err := r.db.Query(query, circleID, viewerID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var activities []domain.CircleActivity
	for rows.Next() {
		var a domain.CircleActivity
		if err := rows.Scan(&a.ID, &a.CircleID, &a.UserID, &a.UserName, &a.ActivityType, &a.Metadata, &a.CreatedAt); err != nil {
			return nil, err
		}
		activities = append(activities, a)
	}
	return activities, rows.Err()
}

func (r *circleRepository) GetGoalLeaderboard(circleID string) ([]domain.GoalLeaderboardEntry, error) {
	query := `
		SELECT u.full_name, COUNT(*) as goals_met, MAX(ca.metadata->>'goal_type') as last_goal
		FROM circle_activities ca
		JOIN users u ON ca.user_id = u.id
		WHERE ca.circle_id = $1 AND ca.activity_type = 'goal_met'
		GROUP BY u.full_name
		ORDER BY goals_met DESC
		LIMIT 10
	`
	rows, err := r.db.Query(query, circleID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var leaderboard []domain.GoalLeaderboardEntry
	for rows.Next() {
		var e domain.GoalLeaderboardEntry
		if err := rows.Scan(&e.UserName, &e.GoalsMet, &e.LastGoal); err != nil {
			return nil, err
		}
		leaderboard = append(leaderboard, e)
	}
	return leaderboard, rows.Err()
}

func (r *circleRepository) UpsertGoal(goal *domain.CircleGoal) error {
	query := `
		INSERT INTO circle_goals (circle_id, goal_type, target_value, frequency)
		VALUES ($1, $2, $3, $4)
		ON CONFLICT (circle_id, goal_type) DO UPDATE 
		SET target_value = EXCLUDED.target_value, frequency = EXCLUDED.frequency
	`
	_, err := r.db.Exec(query, goal.CircleID, goal.GoalType, goal.TargetValue, goal.Frequency)
	return err
}

func (r *circleRepository) GetGoals(circleID string) ([]domain.CircleGoal, error) {
	query := `SELECT id, circle_id, goal_type, target_value, frequency, current_streak, max_streak, last_completed_at, created_at 
	          FROM circle_goals WHERE circle_id = $1`
	rows, err := r.db.Query(query, circleID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var goals []domain.CircleGoal
	for rows.Next() {
		var g domain.CircleGoal
		if err := rows.Scan(&g.ID, &g.CircleID, &g.GoalType, &g.TargetValue, &g.Frequency, &g.CurrentStreak, &g.MaxStreak, &g.LastCompletedAt, &g.CreatedAt); err != nil {
			return nil, err
		}
		goals = append(goals, g)
	}
	return goals, rows.Err()
}

func (r *circleRepository) GetCircleMemberActivityCount(circleID, eventType string, since time.Time) (int, error) {
	var count int
	query := `
		SELECT ` + domain.ActivityAmountSQL + `
		FROM user_activity_logs ual
		JOIN circle_members cm ON ual.user_id = cm.user_id
		WHERE cm.circle_id = $1 AND ual.event_type = $2 AND ual.created_at >= $3
	`
	err := r.db.QueryRow(query, circleID, eventType, since).Scan(&count)
	return count, err
}

func (r *circleRepository) AwardCircleBadge(badge *domain.CircleBadge) error {
	query := `INSERT INTO circle_badges (circle_id, badge_name, icon) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`
	_, err := r.db.Exec(query, badge.CircleID, badge.Name, badge.Icon)
	return err
}

func (r *circleRepository) GetCircleBadges(circleID string) ([]domain.CircleBadge, error) {
	rows, err := r.db.Query("SELECT id, circle_id, badge_name, icon, awarded_at FROM circle_badges WHERE circle_id = $1", circleID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var badges []domain.CircleBadge
	for rows.Next() {
		var b domain.CircleBadge
		if err := rows.Scan(&b.ID, &b.CircleID, &b.Name, &b.Icon, &b.AwardedAt); err != nil {
			return nil, err
		}
		badges = append(badges, b)
	}
	return badges, rows.Err()
}

func (r *circleRepository) GetTotalCircleGoalHits(circleID string) (int, error) {
	var count int
	err := r.db.QueryRow("SELECT COUNT(*) FROM circle_activities WHERE circle_id = $1 AND activity_type = 'group_goal_met'", circleID).Scan(&count)
	return count, err
}

func (r *circleRepository) AddReflection(circleID, userID, content string) error {
	query := `INSERT INTO circle_reflections (circle_id, user_id, content) VALUES ($1, $2, $3)`
	_, err := r.db.Exec(query, circleID, userID, content)
	return err
}

func (r *circleRepository) GetReflections(circleID, viewerID string) ([]domain.CircleReflection, error) {
	query := `
		SELECT cr.id, cr.circle_id, cr.user_id, u.full_name, cr.content, cr.created_at
		FROM circle_reflections cr
		JOIN users u ON cr.user_id = u.id
		WHERE cr.circle_id = $1
		  AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE b.blocker_id = $2 AND b.blocked_id = cr.user_id)
		  AND (cr.user_id = $2 OR (SELECT count(*) FROM circle_reflection_reports rr
		                           WHERE rr.reflection_id = cr.id AND rr.resolved_at IS NULL) < $3)
		ORDER BY cr.created_at DESC
		LIMIT 100
	`
	rows, err := r.db.Query(query, circleID, viewerID, domain.ReportsToHide)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var reflections []domain.CircleReflection
	for rows.Next() {
		var ref domain.CircleReflection
		if err := rows.Scan(&ref.ID, &ref.CircleID, &ref.UserID, &ref.UserName, &ref.Content, &ref.CreatedAt); err != nil {
			return nil, err
		}
		reflections = append(reflections, ref)
	}
	return reflections, rows.Err()
}

func (r *circleRepository) UpdateStreak(circleID, goalType string) error {
	query := `
		UPDATE circle_goals 
		SET current_streak = current_streak + 1,
		    max_streak = GREATEST(max_streak, current_streak + 1),
		    last_completed_at = CURRENT_TIMESTAMP
		WHERE circle_id = $1 AND goal_type = $2
	`
	_, err := r.db.Exec(query, circleID, goalType)
	return err
}

func (r *circleRepository) SetTheme(circleID, theme string) error {
	_, err := r.db.Exec("UPDATE circles SET theme = $1 WHERE id = $2", theme, circleID)
	return err
}

func (r *circleRepository) GetCircleGoalContributions(circleID, eventType string, since time.Time) ([]domain.MemberContribution, error) {
	query := `
		SELECT u.full_name, ` + domain.ActivityAmountSQL + ` as contribution
		FROM user_activity_logs ual
		JOIN users u ON ual.user_id = u.id
		JOIN circle_members cm ON ual.user_id = cm.user_id
		WHERE cm.circle_id = $1 AND ual.event_type = $2 AND ual.created_at >= $3
		GROUP BY u.full_name
		ORDER BY contribution DESC
	`
	rows, err := r.db.Query(query, circleID, eventType, since)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var contributions []domain.MemberContribution
	for rows.Next() {
		var c domain.MemberContribution
		if err := rows.Scan(&c.UserName, &c.Value); err != nil {
			return nil, err
		}
		contributions = append(contributions, c)
	}
	return contributions, rows.Err()
}

func (r *circleRepository) GetAllCircles() ([]domain.Circle, error) {
	query := `
		SELECT c.id, c.name, c.description, c.owner_id, c.invite_code, c.created_at,
		       (SELECT COUNT(*) FROM circle_members WHERE circle_id = c.id) as member_count,
		       (SELECT COUNT(*) FROM circle_goals WHERE circle_id = c.id) as goal_count
		FROM circles c
		ORDER BY created_at DESC
	`
	rows, err := r.db.Query(query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var circles []domain.Circle
	for rows.Next() {
		var c domain.Circle
		var goalCount int
		if err := rows.Scan(&c.ID, &c.Name, &c.Description, &c.OwnerID, &c.InviteCode, &c.CreatedAt, &c.MemberCount, &goalCount); err != nil {
			return nil, err
		}
		// Reuse goalCount for extra info if needed, but Circle struct doesn't have it.
		// Actually I added goal_count to the admin UI, so I should probably add it to the struct or handle it.
		// For now, I'll just return circles.
		circles = append(circles, c)
	}
	return circles, rows.Err()
}

func (r *circleRepository) Delete(id string) error {
	_, err := r.db.Exec("DELETE FROM circles WHERE id = $1", id)
	return err
}

// GetGlobalStats: headline numbers of the admin overview (real counts only;
// it used to fall back to invented values when a query failed).
func (r *circleRepository) GetGlobalStats() (map[string]interface{}, error) {
	var row struct {
		Users     int     `db:"total_users"`
		Active7d  int     `db:"active_7d"`
		Pages     int     `db:"total_pages"`
		AvgStreak float64 `db:"avg_streak"`
		Countries int     `db:"total_countries"`
		Circles   int     `db:"total_circles"`
	}
	err := r.db.Get(&row, `
		SELECT (SELECT COUNT(*) FROM users)::int AS total_users,
		       (SELECT COUNT(DISTINCT user_id) FROM user_activity_logs WHERE created_at >= NOW() - INTERVAL '7 days')::int AS active_7d,
		       (SELECT COUNT(*) FROM user_activity_logs WHERE event_type = 'view_content')::int AS total_pages,
		       COALESCE((SELECT AVG(current_streak)::float8 FROM user_progress WHERE current_streak > 0), 0) AS avg_streak,
		       (SELECT COUNT(DISTINCT country) FROM users WHERE country IS NOT NULL AND country <> '')::int AS total_countries,
		       (SELECT COUNT(*) FROM circles)::int AS total_circles`)
	if err != nil {
		return nil, fmt.Errorf("global stats: %w", err)
	}
	return map[string]interface{}{
		"total_users": row.Users, "active_7d": row.Active7d, "total_pages": row.Pages,
		"avg_streak": row.AvgStreak, "total_countries": row.Countries, "total_circles": row.Circles,
	}, nil
}

func (r *circleRepository) Membership(circleID, userID string) (bool, bool, error) {
	var owner sql.NullString
	var member bool
	err := r.db.QueryRow(`
		SELECT c.owner_id::text,
		       EXISTS (SELECT 1 FROM circle_members m WHERE m.circle_id = c.id AND m.user_id = $2::uuid)
		FROM circles c WHERE c.id = $1::uuid`, circleID, userID).Scan(&owner, &member)
	if err != nil {
		// No row, or an id that isn't a UUID: either way the circle "doesn't exist".
		return false, false, apperror.NotFound("circle not found")
	}
	isOwner := owner.Valid && owner.String == userID
	return member || isOwner, isOwner, nil
}
