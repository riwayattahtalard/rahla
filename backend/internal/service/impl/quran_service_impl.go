package impl

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/common/logger"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/pkg/tafsir"
	"github.com/SafraouOussema/quarn-backend/internal/service"
)

type quranService struct {
	repo   domain.QuranRepository
	tafsir surahTafsirFetcher
}

// surahTafsirFetcher is pkg/tafsir's Client (a fake in tests).
type surahTafsirFetcher interface {
	FetchSurah(ctx context.Context, surah, ayahCount int, lang string) (*tafsir.Surah, error)
}

func NewQuranService(repo domain.QuranRepository, t surahTafsirFetcher) service.QuranService {
	return &quranService{repo: repo, tafsir: t}
}

func (u *quranService) GetAllSurahs() ([]domain.Surah, error) {
	return u.repo.GetSurahs()
}

func (u *quranService) GetWords(surah, ayah int) ([]domain.QuranWord, error) {
	if surah < 1 || surah > domain.TotalSurahs || ayah < 1 {
		return nil, apperror.BadRequest("invalid ayah reference")
	}
	return u.repo.GetWords(surah, ayah)
}

func (u *quranService) GetSurahWords(surah int) ([][]domain.QuranWord, error) {
	if surah < 1 || surah > domain.TotalSurahs {
		return nil, apperror.BadRequest("invalid surah")
	}
	return u.repo.GetSurahWords(surah)
}

func (u *quranService) GetSurahTafsir(ctx context.Context, surah int, lang string) (*tafsir.Surah, error) {
	if surah < 1 || surah > domain.TotalSurahs {
		return nil, apperror.BadRequest("invalid surah")
	}
	count, err := u.repo.AyahCount(surah)
	if err != nil {
		return nil, err
	}
	if count == 0 {
		return nil, apperror.NotFound("surah not found")
	}
	s, err := u.tafsir.FetchSurah(ctx, surah, count, lang)
	if err != nil {
		logger.Warn().Err(err).Int("surah", surah).Msg("surah tafsir fetch failed")
		return nil, apperror.New(http.StatusBadGateway, "TAFSIR_UNAVAILABLE", "tafsir is temporarily unavailable")
	}
	return s, nil
}

func (u *quranService) GetTajweed(surah int) (map[int]json.RawMessage, error) {
	if surah < 1 || surah > domain.TotalSurahs {
		return nil, apperror.BadRequest("invalid surah")
	}
	return u.repo.GetTajweed(surah)
}

func (u *quranService) GetPageContent(page int, lang string, reciterID int) ([]domain.Ayah, error) {
	if page < 1 || page > domain.TotalMushafPages {
		return nil, apperror.BadRequest("page must be between 1 and 604")
	}
	return u.repo.GetAyahsByPage(page, lang, reciterID)
}

func (u *quranService) GetSurahContent(number int, lang string, reciterID int) ([]domain.Ayah, error) {
	if number < 1 || number > domain.TotalSurahs {
		return nil, apperror.NotFound("surah must be between 1 and 114")
	}
	return u.repo.GetAyahsBySurah(number, lang, reciterID)
}

func (u *quranService) GetJuzContent(number int, lang string, reciterID int) ([]domain.Ayah, error) {
	if number < 1 || number > domain.TotalJuz {
		return nil, apperror.NotFound("juz must be between 1 and 30")
	}
	return u.repo.GetAyahsByJuz(number, lang, reciterID)
}

func (u *quranService) GetJuzList() ([]domain.Juz, error) {
	return u.repo.GetJuzList()
}

func (u *quranService) ToggleBookmark(userID, entityType, entityID string) (bool, error) {
	if !domain.ValidBookmark(entityType, entityID) {
		return false, apperror.Validation("a bookmark is a surah (\"36\") or an ayah (\"2:255\")")
	}
	return u.repo.ToggleBookmark(userID, entityType, entityID)
}

func (u *quranService) GetBookmarks(userID string) ([]domain.Bookmark, error) {
	return u.repo.GetBookmarks(userID)
}

func (u *quranService) GetNotes(userID string) ([]domain.AyahNote, error) {
	return u.repo.GetNotes(userID)
}

// SetNote saves the note on a verse; an empty note removes it.
func (u *quranService) SetNote(userID string, surah, ayah int, note string) error {
	if surah < 1 || surah > domain.TotalSurahs || ayah < 1 {
		return apperror.Validation("unknown verse")
	}
	note, ok := domain.CleanNote(note)
	if !ok {
		return apperror.Validation(fmt.Sprintf("a note is at most %d characters", domain.MaxNoteLength))
	}
	found, err := u.repo.SetNote(userID, surah, ayah, note)
	if err != nil {
		return err
	}
	if !found {
		return apperror.NotFound("unknown verse")
	}
	return nil
}

func (u *quranService) AddSurah(s *domain.Surah) error {
	return u.repo.CreateSurah(s)
}

func (u *quranService) UpdateSurah(s *domain.Surah) error {
	return u.repo.UpdateSurah(s)
}

func (u *quranService) DeleteSurah(number int) error {
	return u.repo.DeleteSurah(number)
}

func (u *quranService) AddAyah(a *domain.Ayah) error {
	return u.repo.CreateAyah(a)
}

func (u *quranService) UpdateAyah(a *domain.Ayah) error {
	return u.repo.UpdateAyah(a)
}

func (u *quranService) DeleteAyah(id int) error {
	return u.repo.DeleteAyah(id)
}

func (u *quranService) GetProgress(userID string) (*domain.QuranProgress, error) {
	return u.repo.GetProgress(userID)
}

func (u *quranService) UpdateProgress(p *domain.QuranProgress) error {
	return u.repo.UpdateProgress(p)
}

func (u *quranService) GetLanguageStats() ([]domain.LanguageStat, error) {
	return u.repo.GetLanguageStats()
}
