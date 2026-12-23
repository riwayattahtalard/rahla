package impl

import (
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/service"
)

type azkarService struct {
	repo     domain.AzkarRepository
	activity activityRecorder
}

func NewAzkarService(repo domain.AzkarRepository, activity activityRecorder) service.AzkarService {
	return &azkarService{repo: repo, activity: activity}
}

// GetAzkar returns the adhkar; with a user ("" for a guest), also their
// streak, favourites and where they stopped.
func (u *azkarService) GetAzkar(userID string) ([]domain.AzkarCategory, *domain.UserStreak, error) {
	categories, err := u.repo.GetCategoriesWithItems()
	if err != nil {
		return nil, nil, err
	}
	if userID == "" {
		return categories, &domain.UserStreak{}, nil
	}

	streak, err := u.repo.GetStreak(userID)
	if err != nil {
		return nil, nil, err
	}

	if _, err := u.markFavorites(userID, categories); err != nil {
		return nil, nil, err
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

// CompleteAzkar closes a session of adhkar: it moves the daily streak and records the
// "complete_azkar" activity that dhikr goals, badges, circle goals and the pulse count.
// (Clients used to log "complete_adhkar" themselves, which nothing counted.)
func (u *azkarService) CompleteAzkar(userID, categoryID string, at time.Time) (*domain.UserStreak, error) {
	at = domain.ClampOccurredAt(at, time.Now())
	streak, err := u.repo.UpdateProgress(userID, at)
	if err != nil {
		return nil, err
	}
	if err := u.activity.RecordEvent(userID, "complete_azkar", "azkar", categoryID, map[string]interface{}{domain.MetaOccurredAt: at}); err != nil {
		return nil, err
	}
	return streak, nil
}

func (u *azkarService) ToggleFavorite(userID string, azkarID string) (bool, error) {
	return u.repo.ToggleFavorite(userID, azkarID)
}

func (u *azkarService) GetFavorites(userID string) ([]domain.AzkarCategory, error) {
	all, err := u.repo.GetCategoriesWithItems()
	if err != nil {
		return nil, err
	}

	return u.markFavorites(userID, all)
}

// markFavorites flags the user's favourite categories in place (with where they
// stopped reading) and returns them.
func (u *azkarService) markFavorites(userID string, categories []domain.AzkarCategory) ([]domain.AzkarCategory, error) {
	favIDs, err := u.repo.GetFavorites(userID)
	if err != nil {
		return nil, err
	}
	isFav := make(map[string]bool, len(favIDs))
	for _, id := range favIDs {
		isFav[id] = true
	}
	var favs []domain.AzkarCategory
	for i := range categories {
		if !isFav[categories[i].ID] {
			continue
		}
		idx, err := u.repo.GetFavoriteLastIndex(userID, categories[i].ID)
		if err != nil {
			return nil, err
		}
		categories[i].IsFavorite = true
		categories[i].LastIndex = idx
		favs = append(favs, categories[i])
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

func (u *azkarService) GetAllCategories() ([]domain.AzkarCategory, error) {
	return u.repo.GetCategoriesWithItems()
}
