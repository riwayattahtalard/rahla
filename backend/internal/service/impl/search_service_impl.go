package impl

import (
	"strings"
	"unicode/utf8"

	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/service"
)

type searchService struct {
	repo domain.SearchRepository
}

func NewSearchService(repo domain.SearchRepository) service.SearchService {
	return &searchService{repo: repo}
}

// Translations searched for each app language (others fall back to English).
var searchLangs = map[string]bool{"en": true, "fr": true, "id": true, "ur": true}

func (u *searchService) Search(query, lang string) ([]domain.SearchResult, error) {
	query = strings.TrimSpace(query)
	if utf8.RuneCountInString(query) < 2 || len(query) > 200 {
		return []domain.SearchResult{}, nil
	}
	if !searchLangs[lang] {
		lang = "en"
	}
	return u.repo.GlobalSearch(query, lang)
}
