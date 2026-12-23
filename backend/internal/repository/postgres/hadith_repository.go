package postgres

import (
	"database/sql"
	"fmt"

	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/jmoiron/sqlx"
)

type hadithRepository struct{ db *sqlx.DB }

func NewHadithRepository(db *sqlx.DB) domain.HadithRepository { return &hadithRepository{db: db} }

// hadithText picks the translation column (fixed names, never user input).
func hadithText(lang string) string {
	switch lang {
	case "fr":
		return "h.text_fr"
	case "ar":
		return "''"
	default:
		return "h.text_en"
	}
}

const hadithCols = `h.id, h.collection_slug, h.number, h.chapter, h.text_ar, h.grade, h.reference`

func (r *hadithRepository) Collections(publishedOnly bool) ([]domain.HadithCollection, error) {
	out := []domain.HadithCollection{}
	err := r.db.Select(&out, `
		SELECT c.slug, c.name_ar, c.name_en, c.name_fr, c.source, c.licence, c.published, c.order_index,
		       (SELECT count(*) FROM hadiths h WHERE h.collection_slug = c.slug) AS count
		FROM hadith_collections c
		WHERE c.published OR NOT $1
		ORDER BY c.order_index, c.slug`, publishedOnly)
	return out, err
}

func (r *hadithRepository) Collection(slug string) (*domain.HadithCollection, error) {
	var c domain.HadithCollection
	err := r.db.Get(&c, `
		SELECT c.slug, c.name_ar, c.name_en, c.name_fr, c.source, c.licence, c.published, c.order_index,
		       (SELECT count(*) FROM hadiths h WHERE h.collection_slug = c.slug) AS count
		FROM hadith_collections c WHERE c.slug = $1`, slug)
	if err == sql.ErrNoRows {
		return nil, nil
	}
	return &c, err
}

func (r *hadithRepository) Hadiths(slug, lang string, offset, limit int) ([]domain.Hadith, error) {
	out := []domain.Hadith{}
	err := r.db.Select(&out, fmt.Sprintf(`
		SELECT %s, %s AS text FROM hadiths h
		JOIN hadith_collections c ON c.slug = h.collection_slug AND c.published
		WHERE h.collection_slug = $1 ORDER BY h.number OFFSET $2 LIMIT $3`, hadithCols, hadithText(lang)),
		slug, offset, limit)
	return out, err
}

func (r *hadithRepository) CountPublished() (int, error) {
	var n int
	err := r.db.Get(&n, `SELECT count(*) FROM hadiths h JOIN hadith_collections c ON c.slug = h.collection_slug AND c.published`)
	return n, err
}

const hadithWithCollection = `c.name_ar AS collection_name_ar, c.name_en AS collection_name_en, c.name_fr AS collection_name_fr`

func (r *hadithRepository) NthPublished(n int, lang string) (*domain.Hadith, error) {
	var h domain.Hadith
	err := r.db.Get(&h, fmt.Sprintf(`
		SELECT %s, %s AS text, %s FROM hadiths h
		JOIN hadith_collections c ON c.slug = h.collection_slug AND c.published
		ORDER BY c.order_index, c.slug, h.number OFFSET $1 LIMIT 1`, hadithCols, hadithText(lang), hadithWithCollection), n)
	if err == sql.ErrNoRows {
		return nil, nil
	}
	return &h, err
}

func (r *hadithRepository) Search(q, lang string, limit int) ([]domain.Hadith, error) {
	out := []domain.Hadith{}
	text := hadithText(lang)
	err := r.db.Select(&out, fmt.Sprintf(`
		SELECT %s, %s AS text, %s FROM hadiths h
		JOIN hadith_collections c ON c.slug = h.collection_slug AND c.published
		WHERE arabic_search_key(h.text_ar) LIKE '%%' || arabic_search_key($1) || '%%'
		   OR %s ILIKE '%%' || $1 || '%%'
		ORDER BY c.order_index, c.slug, h.number LIMIT $2`, hadithCols, text, hadithWithCollection, text), q, limit)
	return out, err
}

func (r *hadithRepository) SetPublished(slug string, published bool) (bool, error) {
	res, err := r.db.Exec(`UPDATE hadith_collections SET published = $2, updated_at = now() WHERE slug = $1`, slug, published)
	if err != nil {
		return false, err
	}
	n, err := res.RowsAffected()
	return n == 1, err
}
