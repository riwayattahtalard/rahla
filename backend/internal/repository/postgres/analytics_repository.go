package postgres

import (
	"database/sql"
	"github.com/username/quarn-backend/internal/domain"
)

type analyticsRepository struct {
	db *sql.DB
}

func NewAnalyticsRepository(db *sql.DB) domain.AnalyticsRepository {
	return &analyticsRepository{db: db}
}

func (r *analyticsRepository) LogActivity(activity *domain.UserActivity) error {
	query := `
		INSERT INTO user_activity_logs (user_id, event_type, entity_type, entity_id, metadata)
		VALUES ($1, $2, $3, $4, $5)
	`
	_, err := r.db.Exec(query, activity.UserID, activity.EventType, activity.EntityType, activity.EntityID, activity.Metadata)
	return err
}

func (r *analyticsRepository) GetGlobalStats() (*domain.AnalyticsStats, error) {
	stats := &domain.AnalyticsStats{}

	// 1. Total Users
	err := r.db.QueryRow("SELECT COUNT(*) FROM users").Scan(&stats.TotalUsers)
	if err != nil {
		return nil, err
	}

	// 2. Active Today
	err = r.db.QueryRow("SELECT COUNT(DISTINCT user_id) FROM user_activity_logs WHERE created_at >= CURRENT_DATE").Scan(&stats.ActiveToday)
	if err != nil {
		return nil, err
	}

	// 3. Most Popular Azkar (Simplified)
	rows, err := r.db.Query(`
		SELECT entity_id, COUNT(*) as count 
		FROM user_activity_logs 
		WHERE event_type = 'complete_azkar' 
		GROUP BY entity_id 
		ORDER BY count DESC 
		LIMIT 5
	`)
	if err == nil {
		defer rows.Close()
		for rows.Next() {
			var item domain.PopularItem
			if err := rows.Scan(&item.Name, &item.Count); err == nil {
				stats.MostPopularAzkar = append(stats.MostPopularAzkar, item)
			}
		}
	}

	// 4. Peak Hours
	rows, err = r.db.Query(`
		SELECT EXTRACT(HOUR FROM created_at) as hour, COUNT(*) as count 
		FROM user_activity_logs 
		GROUP BY hour 
		ORDER BY hour ASC
	`)
	if err == nil {
		defer rows.Close()
		for rows.Next() {
			var h domain.ActivityHour
			if err := rows.Scan(&h.Hour, &h.Count); err == nil {
				stats.PeakActivityHours = append(stats.PeakActivityHours, h)
			}
		}
	}

	return stats, nil
}
