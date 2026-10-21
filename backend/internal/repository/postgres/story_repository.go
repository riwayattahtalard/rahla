package postgres

import (
	"database/sql"
	"fmt"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/jmoiron/sqlx"
	"github.com/lib/pq"
)

type storyRepository struct {
	db *sqlx.DB
}

func NewStoryRepository(db *sqlx.DB) domain.StoryRepository {
	return &storyRepository{db: db}
}

// prophetRow scans the lesson arrays, which domain.Prophet keeps as plain slices.
type prophetRow struct {
	domain.Prophet
	LessonsArDB pq.StringArray `db:"lessons_ar"`
	LessonsEnDB pq.StringArray `db:"lessons_en"`
	LessonsFrDB pq.StringArray `db:"lessons_fr"`
}

func (r prophetRow) toDomain() domain.Prophet {
	p := r.Prophet
	p.LessonsAr, p.LessonsEn, p.LessonsFr = []string(r.LessonsArDB), []string(r.LessonsEnDB), []string(r.LessonsFrDB)
	return p
}

const prophetColumns = `p.id, p.slug, p.order_index, p.name_ar, p.name_en, p.name_fr,
	p.epithet_ar, p.epithet_en, p.epithet_fr, p.summary_ar, p.summary_en, p.summary_fr,
	p.lessons_ar, p.lessons_en, p.lessons_fr, p.image_url, p.is_published`

func (r *storyRepository) ListProphets(publishedOnly bool) ([]domain.Prophet, error) {
	var rows []prophetRow
	err := r.db.Select(&rows, `
		SELECT `+prophetColumns+`, COUNT(c.id) AS chapter_count
		FROM prophets p
		LEFT JOIN prophet_story_chapters c ON c.prophet_id = p.id
		WHERE ($1 = false OR p.is_published)
		GROUP BY p.id
		ORDER BY p.order_index, p.id`, publishedOnly)
	if err != nil {
		return nil, fmt.Errorf("list prophets: %w", err)
	}
	out := make([]domain.Prophet, len(rows))
	for i, row := range rows {
		out[i] = row.toDomain()
	}
	return out, nil
}

func (r *storyRepository) getProphet(where string, arg interface{}) (*domain.Prophet, error) {
	var row prophetRow
	err := r.db.Get(&row, `
		SELECT `+prophetColumns+`,
		       (SELECT COUNT(*) FROM prophet_story_chapters c WHERE c.prophet_id = p.id) AS chapter_count
		FROM prophets p WHERE `+where, arg)
	if err == sql.ErrNoRows {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("get prophet: %w", err)
	}
	p := row.toDomain()
	return &p, nil
}

func (r *storyRepository) GetProphet(id int) (*domain.Prophet, error) {
	return r.getProphet("p.id = $1", id)
}

func (r *storyRepository) GetProphetBySlug(slug string) (*domain.Prophet, error) {
	return r.getProphet("p.slug = $1", slug)
}

func (r *storyRepository) Chapters(prophetID int) ([]domain.ProphetChapter, error) {
	chapters := []domain.ProphetChapter{}
	err := r.db.Select(&chapters, `
		SELECT c.id, c.prophet_id, c.order_index, c.title_ar, c.title_en, c.title_fr,
		       c.body_ar, c.body_en, c.body_fr, c.surah_number, c.ayah_start, c.ayah_end,
		       c.image_url, c.audio_url_ar, c.audio_url_en, c.audio_url_fr,
		       COALESCE(s.name_ar, '') AS surah_name_ar, COALESCE(s.name_en, '') AS surah_name_en
		FROM prophet_story_chapters c
		LEFT JOIN surahs s ON s.number = c.surah_number
		WHERE c.prophet_id = $1
		ORDER BY c.order_index, c.id`, prophetID)
	if err != nil {
		return nil, fmt.Errorf("story chapters: %w", err)
	}
	return chapters, nil
}

// Passage returns the verses from:to of a surah with their translation (the
// English one when lang has none) and the reciter's timings.
func (r *storyRepository) Passage(surah, from, to int, lang string, reciterID int) ([]domain.StoryAyah, error) {
	ayahs := []domain.StoryAyah{}
	err := r.db.Select(&ayahs, `
		SELECT a.number_in_surah, a.text_ar,
		       COALESCE(t.translation_text, a.text_en, '') AS translation,
		       s.timestamp_start, s.timestamp_end
		FROM ayahs a
		LEFT JOIN translations t ON t.ayah_id = a.id AND t.language_code = $4
		LEFT JOIN ayah_audio_sync s ON s.ayah_id = a.id AND s.reciter_id = $5
		WHERE a.surah_number = $1 AND a.number_in_surah BETWEEN $2 AND $3
		ORDER BY a.number_in_surah`, surah, from, to, lang, reciterID)
	if err != nil {
		return nil, fmt.Errorf("story passage: %w", err)
	}
	return ayahs, nil
}

func (r *storyRepository) SurahAyahCount(surah int) (int, error) {
	var n int
	err := r.db.Get(&n, `SELECT ayahs_count FROM surahs WHERE number = $1`, surah)
	if err == sql.ErrNoRows {
		return 0, nil
	}
	if err != nil {
		return 0, fmt.Errorf("surah ayah count: %w", err)
	}
	return n, nil
}

// storyWriteErr turns a duplicate slug into a 409 and a missing prophet or
// surah into a 400.
func storyWriteErr(err error, what string) error {
	if pqErr, ok := err.(*pq.Error); ok {
		switch pqErr.Code {
		case "23505":
			return apperror.Conflict("a story with this slug already exists")
		case "23503":
			return apperror.Validation("referenced prophet or surah does not exist")
		}
	}
	return fmt.Errorf("%s: %w", what, err)
}

func (r *storyRepository) CreateProphet(p *domain.Prophet) error {
	err := r.db.QueryRow(`
		INSERT INTO prophets (slug, order_index, name_ar, name_en, name_fr, epithet_ar, epithet_en, epithet_fr,
		                      summary_ar, summary_en, summary_fr, lessons_ar, lessons_en, lessons_fr, image_url, is_published)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16) RETURNING id`,
		p.Slug, p.OrderIndex, p.NameAr, p.NameEn, p.NameFr, p.EpithetAr, p.EpithetEn, p.EpithetFr,
		p.SummaryAr, p.SummaryEn, p.SummaryFr, pq.Array(p.LessonsAr), pq.Array(p.LessonsEn), pq.Array(p.LessonsFr),
		p.ImageURL, p.IsPublished).Scan(&p.ID)
	if err != nil {
		return storyWriteErr(err, "create prophet")
	}
	return nil
}

func (r *storyRepository) UpdateProphet(p *domain.Prophet) error {
	res, err := r.db.Exec(`
		UPDATE prophets SET slug = $2, order_index = $3, name_ar = $4, name_en = $5, name_fr = $6,
		       epithet_ar = $7, epithet_en = $8, epithet_fr = $9, summary_ar = $10, summary_en = $11, summary_fr = $12,
		       lessons_ar = $13, lessons_en = $14, lessons_fr = $15, image_url = $16, is_published = $17,
		       updated_at = NOW()
		WHERE id = $1`,
		p.ID, p.Slug, p.OrderIndex, p.NameAr, p.NameEn, p.NameFr, p.EpithetAr, p.EpithetEn, p.EpithetFr,
		p.SummaryAr, p.SummaryEn, p.SummaryFr, pq.Array(p.LessonsAr), pq.Array(p.LessonsEn), pq.Array(p.LessonsFr),
		p.ImageURL, p.IsPublished)
	if err != nil {
		return storyWriteErr(err, "update prophet")
	}
	return checkOne(res, nil, "story")
}

func (r *storyRepository) DeleteProphet(id int) error {
	return expectOne("story")(r.db.Exec(`DELETE FROM prophets WHERE id = $1`, id))
}

func (r *storyRepository) CreateChapter(c *domain.ProphetChapter) error {
	err := r.db.QueryRow(`
		INSERT INTO prophet_story_chapters (prophet_id, order_index, title_ar, title_en, title_fr, body_ar, body_en, body_fr,
		                                    surah_number, ayah_start, ayah_end, image_url, audio_url_ar, audio_url_en, audio_url_fr)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15) RETURNING id`,
		c.ProphetID, c.OrderIndex, c.TitleAr, c.TitleEn, c.TitleFr, c.BodyAr, c.BodyEn, c.BodyFr,
		c.SurahNumber, c.AyahStart, c.AyahEnd, c.ImageURL, c.AudioURLAr, c.AudioURLEn, c.AudioURLFr).Scan(&c.ID)
	if err != nil {
		return storyWriteErr(err, "create story chapter")
	}
	return nil
}

func (r *storyRepository) UpdateChapter(c *domain.ProphetChapter) error {
	res, err := r.db.Exec(`
		UPDATE prophet_story_chapters SET prophet_id = $2, order_index = $3, title_ar = $4, title_en = $5, title_fr = $6,
		       body_ar = $7, body_en = $8, body_fr = $9, surah_number = $10, ayah_start = $11, ayah_end = $12,
		       image_url = $13, audio_url_ar = $14, audio_url_en = $15, audio_url_fr = $16
		WHERE id = $1`,
		c.ID, c.ProphetID, c.OrderIndex, c.TitleAr, c.TitleEn, c.TitleFr, c.BodyAr, c.BodyEn, c.BodyFr,
		c.SurahNumber, c.AyahStart, c.AyahEnd, c.ImageURL, c.AudioURLAr, c.AudioURLEn, c.AudioURLFr)
	if err != nil {
		return storyWriteErr(err, "update story chapter")
	}
	return checkOne(res, nil, "chapter")
}

func (r *storyRepository) DeleteChapter(id int) error {
	return expectOne("chapter")(r.db.Exec(`DELETE FROM prophet_story_chapters WHERE id = $1`, id))
}
