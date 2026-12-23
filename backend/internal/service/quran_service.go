package service

import (
	"context"
	"encoding/json"

	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/pkg/tafsir"
)

type QuranService interface {
	GetAllSurahs() ([]domain.Surah, error)
	GetSurahContent(number int, lang string, reciterID int) ([]domain.Ayah, error)
	GetPageContent(page int, lang string, reciterID int) ([]domain.Ayah, error)
	GetWords(surah, ayah int) ([]domain.QuranWord, error)
	// GetSurahWords: the word-by-word of a whole surah (offline download).
	GetSurahWords(surah int) ([][]domain.QuranWord, error)
	// GetSurahTafsir: the commentary of a whole surah (offline download).
	GetSurahTafsir(ctx context.Context, surah int, lang string) (*tafsir.Surah, error)
	// GetTajweed: verse number -> [[rule, start, end], ...] for one surah.
	GetTajweed(surah int) (map[int]json.RawMessage, error)
	GetJuzContent(number int, lang string, reciterID int) ([]domain.Ayah, error)
	GetJuzList() ([]domain.Juz, error)
	ToggleBookmark(userID, entityType, entityID string) (bool, error)
	GetBookmarks(userID string) ([]domain.Bookmark, error)
	GetNotes(userID string) ([]domain.AyahNote, error)
	SetNote(userID string, surah, ayah int, note string) error
	GetProgress(userID string) (*domain.QuranProgress, error)
	UpdateProgress(p *domain.QuranProgress) error

	// Admin CRUD
	GetLanguageStats() ([]domain.LanguageStat, error)
	AddSurah(s *domain.Surah) error
	UpdateSurah(s *domain.Surah) error
	DeleteSurah(number int) error
	AddAyah(a *domain.Ayah) error
	UpdateAyah(a *domain.Ayah) error
	DeleteAyah(id int) error
}
