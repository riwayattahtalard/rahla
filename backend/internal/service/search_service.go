package service

import (
	"github.com/username/quarn-backend/internal/domain"
)

type SearchService interface {
	Search(query string) ([]domain.SearchResult, error)
}
