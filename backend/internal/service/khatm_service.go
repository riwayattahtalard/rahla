package service

import "github.com/SafraouOussema/quarn-backend/internal/domain"

type KhatmService interface {
	Status(userID string) (*domain.KhatmStatus, error) // nil when no active plan
	Start(userID string, days int) (*domain.KhatmStatus, error)
	MarkDay(userID string, day int, done bool) (*domain.KhatmStatus, error)
	Abandon(userID string) error
}
