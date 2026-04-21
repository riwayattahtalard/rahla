package domain

import (
	"encoding/json"
	"time"
)

type UserActivity struct {
	ID         int             `json:"id" db:"id"`
	UserID     string          `json:"user_id" db:"user_id"`
	EventType  string          `json:"event_type" db:"event_type"`
	EntityType string          `json:"entity_type" db:"entity_type"`
	EntityID   string          `json:"entity_id" db:"entity_id"`
	Metadata   json.RawMessage `json:"metadata" db:"metadata"`
	CreatedAt  time.Time       `json:"created_at" db:"created_at"`
}

type AnalyticsStats struct {
	TotalUsers         int            `json:"total_users"`
	ActiveToday        int            `json:"active_today"`
	MostPopularAzkar   []PopularItem  `json:"most_popular_azkar"`
	PeakActivityHours  []ActivityHour `json:"peak_activity_hours"`
}

type PopularItem struct {
	Name  string `json:"name"`
	Count int    `json:"count"`
}

type ActivityHour struct {
	Hour  int `json:"hour"`
	Count int `json:"count"`
}

type AnalyticsRepository interface {
	LogActivity(activity *UserActivity) error
	GetGlobalStats() (*AnalyticsStats, error)
}

type AnalyticsUsecase interface {
	RecordEvent(userID, eventType, entityType, entityID string, metadata map[string]interface{}) error
	GetDashboardData() (*AnalyticsStats, error)
}
