package usecase

import (
	"encoding/json"
	"github.com/username/quarn-backend/internal/domain"
)

type analyticsUsecase struct {
	repo domain.AnalyticsRepository
}

func NewAnalyticsUsecase(repo domain.AnalyticsRepository) domain.AnalyticsUsecase {
	return &analyticsUsecase{repo: repo}
}

func (u *analyticsUsecase) RecordEvent(userID, eventType, entityType, entityID string, metadata map[string]interface{}) error {
	metaJSON, _ := json.Marshal(metadata)
	
	activity := &domain.UserActivity{
		UserID:     userID,
		EventType:  eventType,
		EntityType: entityType,
		EntityID:   entityID,
		Metadata:   metaJSON,
	}
	
	return u.repo.LogActivity(activity)
}

func (u *analyticsUsecase) GetDashboardData() (*domain.AnalyticsStats, error) {
	return u.repo.GetGlobalStats()
}
