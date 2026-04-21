package domain

import (
	"time"
)

type AzkarCategory struct {
	ID          string      `json:"id"`
	NameEn      string      `json:"name_en"`
	NameAr      string      `json:"name_ar"`
	Icon        string      `json:"icon"`
	SectionName string      `json:"section_name"`
	IsFavorite  bool        `json:"is_favorite"`
	LastIndex   int         `json:"last_index"`
	Items       []AzkarItem `json:"items,omitempty"`
}

type AzkarItem struct {
	ID          int         `json:"id"`
	CategoryID  string      `json:"category_id"`
	TextAr      string      `json:"text_ar"`
	TextEn      string      `json:"text_en"`
	Reference   string      `json:"reference"`
	TargetCount int         `json:"target_count"`
	Steps       []AzkarStep `json:"steps,omitempty"`
}

type AzkarStep struct {
	ID         int    `json:"id"`
	TextAr     string `json:"text_ar"`
	TextEn     string `json:"text_en"`
	OrderIndex int    `json:"order_index"`
}

type UserStreak struct {
	UserID             string     `json:"user_id"`
	CurrentStreak      int        `json:"current_streak"`
	LastCompletedDate  *time.Time `json:"last_completed_date"`
	LongestStreak      int        `json:"longest_streak"`
	AchievementUnlocked bool       `json:"achievement_unlocked"`
}

type AzkarRepository interface {
	GetCategoriesWithItems() ([]AzkarCategory, error)
	GetStreak(userID string) (*UserStreak, error)
	UpdateProgress(userID string, date time.Time) (*UserStreak, error)
	ToggleFavorite(userID string, azkarID string) (bool, error)
	GetFavorites(userID string) ([]string, error)
	UpdateFavoriteProgress(userID string, azkarID string, index int) error
	GetFavoriteLastIndex(userID string, azkarID string) (int, error)
	CreateItem(item *AzkarItem) error
	GetAllItems() ([]AzkarItem, error)
	GetItemByID(id int) (*AzkarItem, error)
	UpdateItem(item *AzkarItem) error
	DeleteItem(id int) error
	CreateCategory(cat *AzkarCategory) error
}

type AzkarUseCase interface {
	GetAzkar(userID string) ([]AzkarCategory, *UserStreak, error)
	CompleteAzkar(userID string) (*UserStreak, error)
	ToggleFavorite(userID string, azkarID string) (bool, error)
	GetFavorites(userID string) ([]AzkarCategory, error)
	UpdateProgressIndex(userID string, azkarID string, index int) error
	CreateAzkarItem(item *AzkarItem) error
	GetAllAzkarItems() ([]AzkarItem, error)
	UpdateAzkarItem(item *AzkarItem) error
	DeleteAzkarItem(id int) error
	CreateAzkarCategory(cat *AzkarCategory) error
}
