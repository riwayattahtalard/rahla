package postgres

import (
	"fmt"
	"regexp"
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

// latinKey keeps only the latin letters of a query, lower-case, to compare
// transliterated surah names whatever their dashes and apostrophes.
func latinKey(q string) string {
	var b strings.Builder
	for _, r := range strings.ToLower(q) {
		if r >= 'a' && r <= 'z' {
			b.WriteRune(r)
		}
	}
	return b.String()
}

// ayahRef matches a verse reference typed as "2:255" or "2.255".
var ayahRef = regexp.MustCompile(`^(\d{1,3})\s*[:.]\s*(\d{1,3})$`)

// GlobalSearch looks up surahs, azkar and ayahs. Arabic is compared through
// arabic_search_key (migration 0017), so harakat and Uthmani marks don't
// matter. It uses sqlx.Select, which always closes its rows.
func (r *searchRepository) GlobalSearch(query, lang string) ([]domain.SearchResult, error) {
	query = strings.TrimSpace(query)
	q := likePattern(query)
	results := []domain.SearchResult{}

	type ayahRow struct {
		Surah   int    `db:"surah_number"`
		Ayah    int    `db:"number_in_surah"`
		NameEn  string `db:"name_en"`
		NameAr  string `db:"name_ar"`
		Snippet string `db:"snippet"`
	}
	ayahResult := func(a ayahRow) domain.SearchResult {
		return domain.SearchResult{
			Type: "ayah", ID: fmt.Sprintf("%d:%d", a.Surah, a.Ayah),
			TitleAr: a.NameAr, TitleEn: fmt.Sprintf("%s · %d", a.NameEn, a.Ayah), Snippet: a.Snippet,
			Metadata: map[string]interface{}{"surah": a.Surah, "ayah": a.Ayah},
		}
	}
	const ayahSelect = `
		SELECT a.surah_number, a.number_in_surah, s.name_en, s.name_ar,
		       COALESCE(tr.translation_text, a.text_en, '') AS snippet
		FROM ayahs a
		JOIN surahs s ON s.number = a.surah_number
		LEFT JOIN translations tr ON tr.ayah_id = a.id AND tr.language_code = $2`

	// "2:255" goes straight to the verse.
	if m := ayahRef.FindStringSubmatch(query); m != nil {
		var refs []ayahRow
		if err := r.db.Select(&refs, ayahSelect+`
			WHERE a.surah_number = $1::int AND a.number_in_surah = $3::int`, m[1], lang, m[2]); err != nil {
			return nil, fmt.Errorf("search reference: %w", err)
		}
		for _, a := range refs {
			results = append(results, ayahResult(a))
		}
	}

	var surahs []struct {
		Number int    `db:"number"`
		NameAr string `db:"name_ar"`
		NameEn string `db:"name_en"`
		Ayahs  int    `db:"ayahs_count"`
	}
	if err := r.db.Select(&surahs, `
		SELECT number, name_ar, name_en, ayahs_count FROM surahs
		WHERE name_en ILIKE $1 OR arabic_search_key(name_ar) LIKE arabic_search_key($1)
		   OR number::text = $2
		   -- "yasin" finds "Ya-Sin", "al imran" finds "Ali 'Imran"
		   OR (length($3) >= 3 AND regexp_replace(lower(name_en), '[^a-z]', '', 'g') LIKE '%' || $3 || '%')
		ORDER BY number LIMIT 5`, q, query, latinKey(query)); err != nil {
		return nil, fmt.Errorf("search surahs: %w", err)
	}
	for _, s := range surahs {
		results = append(results, domain.SearchResult{
			Type: "surah", ID: fmt.Sprintf("%d", s.Number),
			TitleAr: s.NameAr, TitleEn: s.NameEn, Snippet: fmt.Sprintf("%d · %d", s.Number, s.Ayahs),
			Metadata: map[string]interface{}{"surah": s.Number},
		})
	}

	var ayahs []ayahRow
	if err := r.db.Select(&ayahs, ayahSelect+`
		WHERE a.text_ar_search LIKE arabic_search_key($1)
		   OR tr.translation_text ILIKE $1 OR a.text_en ILIKE $1
		ORDER BY a.surah_number, a.number_in_surah LIMIT 30`, q, lang); err != nil {
		return nil, fmt.Errorf("search ayahs: %w", err)
	}
	for _, a := range ayahs {
		results = append(results, ayahResult(a))
	}

	var azkar []struct {
		ID         int    `db:"id"`
		CategoryID string `db:"category_id"`
		Category   string `db:"category"`
		TextAr     string `db:"text_ar"`
		TextEn     string `db:"text_en"`
	}
	if err := r.db.Select(&azkar, `
		SELECT i.id, COALESCE(i.category_id, '') AS category_id, COALESCE(c.name_en, '') AS category,
		       i.text_ar, COALESCE(i.text_en, '') AS text_en
		FROM azkar_items i LEFT JOIN azkar_categories c ON c.id = i.category_id
		WHERE arabic_search_key(i.text_ar) LIKE arabic_search_key($1) OR i.text_en ILIKE $1
		ORDER BY i.id LIMIT 10`, q); err != nil {
		return nil, fmt.Errorf("search azkar: %w", err)
	}
	for _, a := range azkar {
		snippet := a.TextEn
		if snippet == "" {
			snippet = a.TextAr
		}
		results = append(results, domain.SearchResult{
			Type: "azkar", ID: fmt.Sprintf("%d", a.ID),
			TitleAr: "ذكر", TitleEn: a.Category, Snippet: snippet,
			Metadata: map[string]interface{}{"category_id": a.CategoryID, "item_id": a.ID},
		})
	}
	return results, nil
}
