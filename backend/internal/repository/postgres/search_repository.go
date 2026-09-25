package postgres

import (
	"fmt"

	"github.com/jmoiron/sqlx"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
)

type searchRepository struct {
	db *sqlx.DB
}

func NewSearchRepository(db *sqlx.DB) domain.SearchRepository {
	return &searchRepository{db: db}
}

func (r *searchRepository) GlobalSearch(query string) ([]domain.SearchResult, error) {
	var results []domain.SearchResult
	q := "%" + query + "%"

	// 1. Search Surahs
	surahRows, _ := r.db.Query(`SELECT number, name_ar, name_en FROM surahs WHERE name_en ILIKE $1 OR name_ar ILIKE $1 LIMIT 5`, q)
	for surahRows != nil && surahRows.Next() {
		var n int
		var ar, en string
		surahRows.Scan(&n, &ar, &en)
		results = append(results, domain.SearchResult{
			Type: "surah",
			ID: fmt.Sprintf("%d", n),
			TitleAr: ar,
			TitleEn: en,
			Snippet: fmt.Sprintf("Surah #%d", n),
		})
	}

	// 2. Search Azkar
	azkarRows, _ := r.db.Query(`SELECT id, text_ar, text_en FROM azkar_items WHERE text_ar ILIKE $1 OR text_en ILIKE $1 LIMIT 10`, q)
	for azkarRows != nil && azkarRows.Next() {
		var id int
		var ar, en string
		azkarRows.Scan(&id, &ar, &en)
		results = append(results, domain.SearchResult{
			Type: "azkar",
			ID: fmt.Sprintf("%d", id),
			TitleAr: "Dhikr",
			TitleEn: "Remembrance",
			Snippet: en, // Using the translation as snippet
		})
	}

	// 3. Search Ayahs
	ayahRows, _ := r.db.Query(`
		SELECT a.surah_number, a.number_in_surah, a.text_ar, a.text_en, s.name_en 
		FROM ayahs a
		JOIN surahs s ON s.number = a.surah_number
		WHERE a.text_ar ILIKE $1 OR a.text_en ILIKE $1 
		LIMIT 10`, q)
	for ayahRows != nil && ayahRows.Next() {
		var surahNum, ayahNum int
		var ar, en, sName string
		ayahRows.Scan(&surahNum, &ayahNum, &ar, &en, &sName)
		results = append(results, domain.SearchResult{
			Type: "ayah",
			ID: fmt.Sprintf("%d:%d", surahNum, ayahNum),
			TitleAr: "Ayah",
			TitleEn: fmt.Sprintf("%s · %d", sName, ayahNum),
			Snippet: en,
		})
	}

	return results, nil
}
