package service

import (
	"github.com/SafraouOussema/quarn-backend/internal/domain"
)

type InnovationService interface {
	GetGarden(userID string) (*domain.GardenState, error)
	TendGarden(userID, activityType string) (*domain.GardenState, error)
	GetCompassGuidance(userID, mood string) ([]domain.GuidanceItem, error)
	BroadcastPulse(userID string) error
	GetLivePulses() ([]domain.PulsePoint, error)
}
