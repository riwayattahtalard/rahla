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

func (u *audioUsecase) ListAllAudio() ([]domain.AudioMetadata, error) {
	return u.audioRepo.ListAll()
}

func (u *audioUsecase) DeleteAudio(id int) error {
	return u.audioRepo.Delete(id)
}

func (u *audioUsecase) GetReciters() ([]domain.Reciter, error) {
	return u.audioRepo.GetReciters()
}

func (u *audioUsecase) CreateReciter(r *domain.Reciter) error {
	return u.audioRepo.CreateReciter(r)
}

func (u *audioUsecase) UpdateReciter(r *domain.Reciter) error {
	return u.audioRepo.UpdateReciter(r)
}

func (u *audioUsecase) DeleteReciter(id int) error {
	return u.audioRepo.DeleteReciter(id)
}
