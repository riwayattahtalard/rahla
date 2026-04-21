package usecase

import (
	"github.com/username/quarn-backend/internal/domain"
)

type searchUseCase struct {
	repo domain.SearchRepository
}

func NewSearchUseCase(repo domain.SearchRepository) domain.SearchUseCase {
	return &searchUseCase{repo: repo}
}

func (u *searchUseCase) Search(query string) ([]domain.SearchResult, error) {
	if len(query) < 2 {
		return []domain.SearchResult{}, nil
	}
	return u.repo.GlobalSearch(query)
}
