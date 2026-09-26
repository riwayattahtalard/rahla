package postgres

import (
	"fmt"
	"strings"

	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/jmoiron/sqlx"
)

type searchRepository struct {
	db *sqlx.DB
}

func NewSearchRepository(db *sqlx.DB) domain.SearchRepository {
	return &searchRepository{db: db}
}

// likePattern escapes LIKE wildcards typed by the user, so "50%" is literal.
func likePattern(q string) string {
	r := strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`)
	return "%" + r.Replace(q) + "%"
}

// GlobalSearch looks up surahs, azkar and ayahs. It uses sqlx.Select, which
// always closes its rows — the previous version leaked three pooled
// connections per search, exhausting the pool after a few searches.
func (r *searchRepository) GlobalSearch(query string) ([]domain.SearchResult, error) {
	q := likePattern(strings.TrimSpace(query))
	results := []domain.SearchResult{}

	var surahs []struct {
		Number int    `db:"number"`
		NameAr string `db:"name_ar"`
		NameEn string `db:"name_en"`
	}
	if err := r.db.Select(&surahs, `
		SELECT number, name_ar, name_en FROM surahs
		WHERE name_en ILIKE $1 OR name_ar ILIKE $1
		ORDER BY number LIMIT 5`, q); err != nil {
		return nil, fmt.Errorf("search surahs: %w", err)
	}
	for _, s := range surahs {
		results = append(results, domain.SearchResult{
			Type: "surah", ID: fmt.Sprintf("%d", s.Number),
			TitleAr: s.NameAr, TitleEn: s.NameEn, Snippet: fmt.Sprintf("Surah #%d", s.Number),
		})
	}

	var azkar []struct {
		ID     int    `db:"id"`
		TextEn string `db:"text_en"`
	}
	if err := r.db.Select(&azkar, `
		SELECT id, COALESCE(text_en, '') AS text_en FROM azkar_items
		WHERE text_ar ILIKE $1 OR text_en ILIKE $1
		ORDER BY id LIMIT 10`, q); err != nil {
		return nil, fmt.Errorf("search azkar: %w", err)
	}
	for _, a := range azkar {
		results = append(results, domain.SearchResult{
			Type: "azkar", ID: fmt.Sprintf("%d", a.ID),
			TitleAr: "Dhikr", TitleEn: "Remembrance", Snippet: a.TextEn,
		})
	}

	var ayahs []struct {
		Surah  int    `db:"surah_number"`
		Ayah   int    `db:"number_in_surah"`
		TextEn string `db:"text_en"`
		Name   string `db:"name_en"`
	}
	if err := r.db.Select(&ayahs, `
		SELECT a.surah_number, a.number_in_surah, COALESCE(a.text_en, '') AS text_en, s.name_en
		FROM ayahs a JOIN surahs s ON s.number = a.surah_number
		WHERE a.text_ar ILIKE $1 OR a.text_en ILIKE $1
		ORDER BY a.surah_number, a.number_in_surah LIMIT 10`, q); err != nil {
		return nil, fmt.Errorf("search ayahs: %w", err)
	}
	for _, a := range ayahs {
		results = append(results, domain.SearchResult{
			Type: "ayah", ID: fmt.Sprintf("%d:%d", a.Surah, a.Ayah),
			TitleAr: "Ayah", TitleEn: fmt.Sprintf("%s · %d", a.Name, a.Ayah), Snippet: a.TextEn,
		})
	}
	return results, nil
}
