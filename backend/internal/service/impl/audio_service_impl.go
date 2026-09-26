package impl

import (
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/service"
)

type audioService struct {
	audioRepo domain.AudioRepository
}

func NewAudioService(audioRepo domain.AudioRepository) service.AudioService {
	return &audioService{
		audioRepo: audioRepo,
	}
}

func (u *audioService) GetAudioForEntity(entityType string, entityID string, reciterID int) (*domain.AudioMetadata, error) {
	return u.audioRepo.GetByEntity(entityType, entityID, reciterID)
}

func (u *audioService) ListAllAudio() ([]domain.AudioMetadata, error) {
	return u.audioRepo.ListAll()
}

func (u *audioService) DeleteAudio(id int) error {
	return u.audioRepo.Delete(id)
}

func (u *audioService) GetReciters() ([]domain.Reciter, error) {
	return u.audioRepo.GetReciters()
}

func (u *audioService) CreateReciter(r *domain.Reciter) error {
	return u.audioRepo.CreateReciter(r)
}

func (u *audioService) UpdateReciter(r *domain.Reciter) error {
	return u.audioRepo.UpdateReciter(r)
}

func (u *audioService) DeleteReciter(id int) error {
	return u.audioRepo.DeleteReciter(id)
}

func (u *audioService) RegisterAudio(a *domain.AudioMetadata) error {
	return u.audioRepo.Create(a)
}

func (u *audioService) HasAudioForEntities(entityType string, entityIDs []string) (map[string]bool, error) {
	return u.audioRepo.HasAudioForEntities(entityType, entityIDs)
}
