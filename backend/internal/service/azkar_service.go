package service

import (
	"github.com/SafraouOussema/quarn-backend/internal/domain"
)

type AzkarService interface {
	GetAzkar(userID string) ([]domain.AzkarCategory, *domain.UserStreak, error)
	CompleteAzkar(userID, categoryID string) (*domain.UserStreak, error)
	ToggleFavorite(userID string, azkarID string) (bool, error)
	GetFavorites(userID string) ([]domain.AzkarCategory, error)
	UpdateProgressIndex(userID string, azkarID string, index int) error
	GetAllCategories() ([]domain.AzkarCategory, error)
	CreateAzkarItem(item *domain.AzkarItem) error
	GetAllAzkarItems() ([]domain.AzkarItem, error)
	UpdateAzkarItem(item *domain.AzkarItem) error
	DeleteAzkarItem(id int) error
	CreateAzkarCategory(cat *domain.AzkarCategory) error
}
