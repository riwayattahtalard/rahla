package service

import "github.com/SafraouOussema/quarn-backend/internal/domain"

// InsightsService is the admin overview of the Path and kids mode.
type InsightsService interface {
	Insights() (*domain.Insights, error)
}
