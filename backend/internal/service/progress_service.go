package service

import "github.com/SafraouOussema/quarn-backend/internal/domain"

// ProgressService is the gamification layer: XP, daily goal, streak, leagues, quests.
type ProgressService interface {
	// AwardForEvent is called by AnalyticsService.RecordEvent for every activity.
	AwardForEvent(userID, eventType, entityType string, metadata map[string]interface{}) error
	Summary(userID string) (*domain.ProgressSummary, error)
	UpdateSettings(userID string, dailyGoal *int, timezone *string) (*domain.ProgressSummary, error)
	ClaimQuest(userID, key string) (*domain.ProgressSummary, error)
	Leagues(userID string) ([]domain.CircleLeague, error)
}
