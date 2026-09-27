package service

import "github.com/SafraouOussema/quarn-backend/internal/domain"

// KidsService manages children's profiles and their Qaida progress.
// Every call is made by the parent: a child that is not theirs is "not found".
type KidsService interface {
	Curriculum() []domain.QaidaUnit
	ListKids(parentID string) ([]domain.KidSummary, error)
	CreateKid(parentID, name, avatar string) (*domain.KidProfile, error)
	UpdateKid(parentID string, kidID int, name, avatar string) (*domain.KidProfile, error)
	DeleteKid(parentID string, kidID int) error
	Progress(parentID string, kidID int) ([]domain.KidLessonProgress, error)
	CompleteLesson(parentID string, kidID int, lessonKey string, mistakes int) (*domain.LessonResult, error)
}
