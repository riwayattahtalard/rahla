package usecase

import (
	"github.com/username/quarn-backend/internal/domain"
)

type audioUsecase struct {
	audioRepo domain.AudioRepository
}

func NewAudioUsecase(audioRepo domain.AudioRepository) domain.AudioUsecase {
	return &audioUsecase{
		audioRepo: audioRepo,
	}
}

func (u *audioUsecase) GetAudioForEntity(entityType string, entityID string, reciterID int) (*domain.AudioMetadata, error) {
	return u.audioRepo.GetByEntity(entityType, entityID, reciterID)
}

func (u *audioUsecase) GetReciters() ([]domain.Reciter, error) {
	return u.audioRepo.GetReciters()
}

