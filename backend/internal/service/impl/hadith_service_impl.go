package impl

import (
	"strings"
	"time"
	"unicode/utf8"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/service"
)

// HadithPageSize: hadiths per page of a collection.
const HadithPageSize = 20

type hadithService struct{ repo domain.HadithRepository }

func NewHadithService(repo domain.HadithRepository) service.HadithService {
	return &hadithService{repo: repo}
}

func (s *hadithService) Collections() ([]domain.HadithCollection, error) {
	return s.repo.Collections(true)
}

func (s *hadithService) Collection(slug, lang string, page int) (*domain.HadithCollection, []domain.Hadith, error) {
	c, err := s.repo.Collection(slug)
	if err != nil {
		return nil, nil, err
	}
	if c == nil || !c.Published {
		return nil, nil, apperror.NotFound("collection not found")
	}
	if page < 1 {
		page = 1
	}
	hadiths, err := s.repo.Hadiths(slug, lang, (page-1)*HadithPageSize, HadithPageSize)
	return c, hadiths, err
}

// Today walks the published hadiths one per day, the same for everyone on a
// date (counted in days since 2026-01-01, UTC).
func (s *hadithService) Today(day time.Time, lang string) (*domain.Hadith, error) {
	n, err := s.repo.CountPublished()
	if err != nil || n == 0 {
		return nil, err
	}
	epoch := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)
	u := day.UTC()
	midnight := time.Date(u.Year(), u.Month(), u.Day(), 0, 0, 0, 0, time.UTC)
	d := int(midnight.Sub(epoch).Hours()) / 24 // whole days, also before the epoch
	idx := ((d % n) + n) % n
	return s.repo.NthPublished(idx, lang)
}

func (s *hadithService) Search(q, lang string) ([]domain.Hadith, error) {
	q = strings.TrimSpace(q)
	if utf8.RuneCountInString(q) < 2 {
		return nil, apperror.BadRequest("search needs at least 2 characters")
	}
	if utf8.RuneCountInString(q) > 100 {
		return nil, apperror.BadRequest("search is too long")
	}
	return s.repo.Search(q, lang, 30)
}

func (s *hadithService) AdminCollections() ([]domain.HadithCollection, error) {
	return s.repo.Collections(false)
}

func (s *hadithService) SetPublished(slug string, published bool) error {
	ok, err := s.repo.SetPublished(slug, published)
	if err != nil {
		return err
	}
	if !ok {
		return apperror.NotFound("collection not found")
	}
	return nil
}
