package service

import (
	"github.com/SafraouOussema/quarn-backend/internal/domain"
)

type AnalyticsService interface {
	RecordEvent(userID, eventType, entityType, entityID string, metadata map[string]interface{}) error
	// RecordClientEvent is RecordEvent for events reported by the app: only
	// domain.ClientEventTypes are accepted.
	RecordClientEvent(userID, eventType, entityType, entityID string, metadata map[string]interface{}) error
	GetDashboardData() (*domain.AnalyticsStats, error)
	GetUserJourney(userID string) (*domain.SpiritualJourney, error)
	GetPublicJourney(userID string) (*domain.SpiritualJourney, error)
	UpdatePrivacy(userID string, public bool) error
	GetMonthlyRecap(userID, month string) (*domain.MonthlyRecap, error)
	GetAudioStats(userID string) (*domain.AudioStats, error)
}
