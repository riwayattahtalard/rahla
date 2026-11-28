package service

import (
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/domain"
)

type KhatmService interface {
	Status(userID string) (*domain.KhatmStatus, error) // nil when no active plan
	// Start begins a plan today, or on startOn (up to 90 days ahead: the 1st of Ramadan).
	Start(userID string, days int, startOn *time.Time) (*domain.KhatmStatus, error)
	MarkDay(userID string, day int, done bool) (*domain.KhatmStatus, error)
	Abandon(userID string) error
}
