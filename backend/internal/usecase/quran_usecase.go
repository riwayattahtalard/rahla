package usecase

import (
	"github.com/username/quarn-backend/internal/domain"
)

type quranUseCase struct {
	repo domain.QuranRepository
}

func NewQuranUseCase(repo domain.QuranRepository) domain.QuranUseCase {
	return &quranUseCase{repo: repo}
}

func (u *quranUseCase) GetAllSurahs() ([]domain.Surah, error) {
	return u.repo.GetSurahs()
}

func (u *quranUseCase) GetSurahContent(number int, lang string, reciterID int) ([]domain.Ayah, error) {
	return u.repo.GetAyahsBySurah(number, lang, reciterID)
}

func (u *quranUseCase) GetJuzContent(number int, lang string, reciterID int) ([]domain.Ayah, error) {
	return u.repo.GetAyahsByJuz(number, lang, reciterID)
}


func (u *quranUseCase) GetJuzList() ([]domain.Juz, error) {
	return u.repo.GetJuzList()
}

func (u *quranUseCase) ToggleBookmark(userID, entityType, entityID string) (bool, error) {
	return u.repo.ToggleBookmark(userID, entityType, entityID)
}

func (u *quranUseCase) GetBookmarks(userID string) ([]domain.Bookmark, error) {
	return u.repo.GetBookmarks(userID)
}

func (u *quranUseCase) AddSurah(s *domain.Surah) error {
	return u.repo.CreateSurah(s)
}

func (u *quranUseCase) UpdateSurah(s *domain.Surah) error {
	return u.repo.UpdateSurah(s)
}

func (u *quranUseCase) DeleteSurah(number int) error {
	return u.repo.DeleteSurah(number)
}

func (u *quranUseCase) AddAyah(a *domain.Ayah) error {
	return u.repo.CreateAyah(a)
}

func (u *quranUseCase) UpdateAyah(a *domain.Ayah) error {
	return u.repo.UpdateAyah(a)
}

func (u *quranUseCase) DeleteAyah(id int) error {
	return u.repo.DeleteAyah(id)
}

func (u *quranUseCase) GetProgress(userID string) (*domain.QuranProgress, error) {
	return u.repo.GetProgress(userID)
}

func (u *quranUseCase) UpdateProgress(p *domain.QuranProgress) error {
	return u.repo.UpdateProgress(p)
}
