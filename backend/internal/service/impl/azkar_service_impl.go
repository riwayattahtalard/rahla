package impl

import (
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/service"
)

type azkarService struct {
	repo domain.AzkarRepository
}

func NewAzkarService(repo domain.AzkarRepository) service.AzkarService {
	return &azkarService{repo: repo}
}

func (u *azkarService) GetAzkar(userID string) ([]domain.AzkarCategory, *domain.UserStreak, error) {
	categories, err := u.repo.GetCategoriesWithItems()
	if err != nil {
		return nil, nil, err
	}

	streak, err := u.repo.GetStreak(userID)
	if err != nil {
		return nil, nil, err
	}

	// Fetch favorites to mark and set last index
	rows, err := u.repo.GetFavorites(userID)
	if err == nil {
		favMap := make(map[string]bool)
		for _, f := range rows {
			favMap[f] = true
		}
		for i := range categories {
			if favMap[categories[i].ID] {
				categories[i].IsFavorite = true
				idx, _ := u.repo.GetFavoriteLastIndex(userID, categories[i].ID)
				categories[i].LastIndex = idx
			}
		}
	}

	if streak.LastCompletedDate != nil {
		today := time.Now().Truncate(24 * time.Hour)
		yesterday := today.AddDate(0, 0, -1)
		last := streak.LastCompletedDate.Truncate(24 * time.Hour)
		if last.Before(yesterday) {
			streak.CurrentStreak = 0
		}
	}

	return categories, streak, nil
}

func (u *azkarService) CompleteAzkar(userID string) (*domain.UserStreak, error) {
	now := time.Now()
	return u.repo.UpdateProgress(userID, now)
}

func (u *azkarService) ToggleFavorite(userID string, azkarID string) (bool, error) {
	return u.repo.ToggleFavorite(userID, azkarID)
}

func (u *azkarService) GetFavorites(userID string) ([]domain.AzkarCategory, error) {
	all, err := u.repo.GetCategoriesWithItems()
	if err != nil {
		return nil, err
	}

	favIDs, err := u.repo.GetFavorites(userID)
	if err != nil {
		return nil, err
	}

	favMap := make(map[string]bool)
	for _, f := range favIDs {
		favMap[f] = true
	}

	var favs []domain.AzkarCategory
	for _, c := range all {
		if favMap[c.ID] {
			c.IsFavorite = true
			idx, _ := u.repo.GetFavoriteLastIndex(userID, c.ID)
			c.LastIndex = idx
			favs = append(favs, c)
		}
	}

	return favs, nil
}

func (u *azkarService) UpdateProgressIndex(userID string, azkarID string, index int) error {
	return u.repo.UpdateFavoriteProgress(userID, azkarID, index)
}

func (u *azkarService) CreateAzkarItem(item *domain.AzkarItem) error {
	return u.repo.CreateItem(item)
}

func (u *azkarService) GetAllAzkarItems() ([]domain.AzkarItem, error) {
	return u.repo.GetAllItems()
}

func (u *azkarService) UpdateAzkarItem(item *domain.AzkarItem) error {
	return u.repo.UpdateItem(item)
}

func (u *azkarService) DeleteAzkarItem(id int) error {
	return u.repo.DeleteItem(id)
}

func (u *azkarService) CreateAzkarCategory(cat *domain.AzkarCategory) error {
	return u.repo.CreateCategory(cat)
}
