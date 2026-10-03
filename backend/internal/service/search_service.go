package service

import (
	"github.com/SafraouOussema/quarn-backend/internal/domain"
)

type SearchService interface {
	Search(query, lang string) ([]domain.SearchResult, error)
}
