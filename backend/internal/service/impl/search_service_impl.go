package impl

import (
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/service"
)

type searchService struct {
	repo domain.SearchRepository
}

func NewSearchService(repo domain.SearchRepository) service.SearchService {
	return &searchService{repo: repo}
}

func (u *searchService) Search(query string) ([]domain.SearchResult, error) {
	if len(query) < 2 {
		return []domain.SearchResult{}, nil
	}
	return u.repo.GlobalSearch(query)
}
