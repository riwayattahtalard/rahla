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

func (u *audioUsecase) GetAudioForEntity(entityType string, entityID string) (*domain.AudioMetadata, error) {
	// For now, we just fetch from DB. 
	// Future: In integrated MinIO/S3, this would generate a Presigned URL if the file is private.
	return u.audioRepo.GetByEntity(entityType, entityID)
}
