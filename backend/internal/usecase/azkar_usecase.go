package usecase

import (
	"time"

	"github.com/username/quarn-backend/internal/domain"
)

type azkarUseCase struct {
	repo domain.AzkarRepository
}

func NewAzkarUseCase(repo domain.AzkarRepository) domain.AzkarUseCase {
	return &azkarUseCase{repo: repo}
}

func (u *azkarUseCase) GetAzkar(userID string) ([]domain.AzkarCategory, *domain.UserStreak, error) {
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

func (u *azkarUseCase) CompleteAzkar(userID string) (*domain.UserStreak, error) {
	now := time.Now()
	return u.repo.UpdateProgress(userID, now)
}

func (u *azkarUseCase) ToggleFavorite(userID string, azkarID string) (bool, error) {
	return u.repo.ToggleFavorite(userID, azkarID)
}

func (u *azkarUseCase) GetFavorites(userID string) ([]domain.AzkarCategory, error) {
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

func (u *azkarUseCase) UpdateProgressIndex(userID string, azkarID string, index int) error {
	return u.repo.UpdateFavoriteProgress(userID, azkarID, index)
}

func (u *azkarUseCase) CreateAzkarItem(item *domain.AzkarItem) error {
	return u.repo.CreateItem(item)
}

func (u *azkarUseCase) GetAllAzkarItems() ([]domain.AzkarItem, error) {
	return u.repo.GetAllItems()
}

func (u *azkarUseCase) UpdateAzkarItem(item *domain.AzkarItem) error {
	return u.repo.UpdateItem(item)
}

func (u *azkarUseCase) DeleteAzkarItem(id int) error {
	return u.repo.DeleteItem(id)
}

func (u *azkarUseCase) CreateAzkarCategory(cat *domain.AzkarCategory) error {
	return u.repo.CreateCategory(cat)
}
