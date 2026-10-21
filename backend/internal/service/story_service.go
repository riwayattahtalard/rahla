package service

import "github.com/SafraouOussema/quarn-backend/internal/domain"

// StoryService serves the stories of the prophets: localised for readers,
// with every translation for the admin.
type StoryService interface {
	List(lang string) ([]domain.StorySummary, error)
	// Get returns a published story with each chapter's Quran passage, timed for reciterID.
	Get(slug, lang string, reciterID int) (*domain.Story, error)

	AdminList() ([]domain.Prophet, error)
	AdminChapters(prophetID int) ([]domain.ProphetChapter, error)
	CreateProphet(p *domain.Prophet) error
	UpdateProphet(p *domain.Prophet) error
	DeleteProphet(id int) error
	CreateChapter(c *domain.ProphetChapter) error
	UpdateChapter(c *domain.ProphetChapter) error
	DeleteChapter(id int) error
}
