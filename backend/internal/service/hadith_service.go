package service

import (
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/domain"
)

type HadithService interface {
	Collections() ([]domain.HadithCollection, error)
	// Collection and one page of its hadiths (published collections only).
	Collection(slug, lang string, page int) (*domain.HadithCollection, []domain.Hadith, error)
	// Today: the same hadith for everyone on a given date; nil when none is published.
	Today(day time.Time, lang string) (*domain.Hadith, error)
	Search(q, lang string) ([]domain.Hadith, error)
	AdminCollections() ([]domain.HadithCollection, error)
	SetPublished(slug string, published bool) error
}
