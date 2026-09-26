package service

import (
	"github.com/SafraouOussema/quarn-backend/internal/domain"
)

type AudioService interface {
	GetAudioForEntity(entityType string, entityID string, reciterID int) (*domain.AudioMetadata, error)
	ListAllAudio() ([]domain.AudioMetadata, error)
	RegisterAudio(a *domain.AudioMetadata) error
	HasAudioForEntities(entityType string, entityIDs []string) (map[string]bool, error)
	DeleteAudio(id int) error

	GetReciters() ([]domain.Reciter, error)
	CreateReciter(r *domain.Reciter) error
	UpdateReciter(r *domain.Reciter) error
	DeleteReciter(id int) error
}
