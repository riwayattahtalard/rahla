package postgres

import (
	"database/sql"
	"encoding/json"

	"github.com/SafraouOussema/quarn-backend/internal/common/logger"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/jmoiron/sqlx"
)

type quranRepository struct {
	db *sqlx.DB
}

func NewQuranRepository(db *sqlx.DB) domain.QuranRepository {
	return &quranRepository{db: db}
}

func (r *quranRepository) GetSurahs() ([]domain.Surah, error) {
	rows, err := r.db.Query("SELECT number, name_ar, name_en, revelation_type, ayahs_count FROM surahs ORDER BY number")
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var surahs []domain.Surah
	for rows.Next() {
		var s domain.Surah
		if err := rows.Scan(&s.Number, &s.NameAr, &s.NameEn, &s.RevelationType, &s.AyahsCount); err != nil {
			return nil, err
		}
		surahs = append(surahs, s)
	}
	return surahs, rows.Err()
}

func (r *quranRepository) GetAyahsBySurah(surahNumber int, lang string, reciterID int) ([]domain.Ayah, error) {
	if lang == "" {
		lang = "en"
	}
	query := `
		SELECT a.id, a.surah_number, a.number_in_surah, a.text_ar, a.text_en, 
		       COALESCE(t.translation_text, a.text_en) as translation,
		       a.juz_number, 
		       s.timestamp_start, s.timestamp_end, s.word_timings 
		FROM ayahs a
		LEFT JOIN translations t ON t.ayah_id = a.id AND t.language_code = $2
		LEFT JOIN ayah_audio_sync s ON s.ayah_id = a.id AND s.reciter_id = $3
		WHERE a.surah_number = $1 
		ORDER BY a.number_in_surah`

	return r.queryAyahs(query, surahNumber, lang, reciterID)
}

// GetWords returns the words of one ayah with their English meaning.
func (r *quranRepository) GetWords(surah, ayah int) ([]domain.QuranWord, error) {
	words := []domain.QuranWord{}
	err := r.db.Select(&words, `SELECT position, text_uthmani, translation_en, transliteration
		FROM quran_words WHERE surah_number = $1 AND ayah_number = $2 ORDER BY position`, surah, ayah)
	return words, err
}

// GetSurahWords returns the words of every ayah of a surah, grouped by ayah.
func (r *quranRepository) GetSurahWords(surah int) ([][]domain.QuranWord, error) {
	rows := []struct {
		Ayah int `db:"ayah_number"`
		domain.QuranWord
	}{}
	if err := r.db.Select(&rows, `SELECT ayah_number, position, text_uthmani, translation_en, transliteration
		FROM quran_words WHERE surah_number = $1 ORDER BY ayah_number, position`, surah); err != nil {
		return nil, err
	}
	out := [][]domain.QuranWord{}
	for _, row := range rows {
		for len(out) < row.Ayah {
			out = append(out, []domain.QuranWord{})
		}
		out[row.Ayah-1] = append(out[row.Ayah-1], row.QuranWord)
	}
	return out, nil
}

func (r *quranRepository) AyahCount(surah int) (int, error) {
	var n int
	err := r.db.Get(&n, `SELECT count(*) FROM ayahs WHERE surah_number = $1`, surah)
	return n, err
}

// GetTajweed returns the tajweed spans of a surah's verses. A verse whose
// text changed since the spans were generated (md5) gets none: an uncoloured
// verse rather than colours on the wrong letters.
func (r *quranRepository) GetTajweed(surah int) (map[int]json.RawMessage, error) {
	rows := []struct {
		Ayah  int    `db:"number_in_surah"`
		Spans []byte `db:"spans"`
	}{}
	if err := r.db.Select(&rows, `
		SELECT t.number_in_surah, t.spans
		FROM ayah_tajweed t
		JOIN ayahs a ON a.surah_number = t.surah_number AND a.number_in_surah = t.number_in_surah
		WHERE t.surah_number = $1 AND md5(a.text_ar) = t.text_md5`, surah); err != nil {
		return nil, err
	}
	out := make(map[int]json.RawMessage, len(rows))
	for _, row := range rows {
		out[row.Ayah] = row.Spans
	}
	return out, nil
}

// GetAyahsByPage returns the ayahs printed on one page of the Madani mushaf
// (1-604), with their surah names for the page headers.
func (r *quranRepository) GetAyahsByPage(page int, lang string, reciterID int) ([]domain.Ayah, error) {
	if lang == "" {
		lang = "en"
	}
	rows, err := r.db.Query(`
		SELECT a.id, a.surah_number, a.number_in_surah, a.text_ar, a.text_en,
		       COALESCE(t.translation_text, a.text_en) AS translation,
		       a.juz_number, s.timestamp_start, s.timestamp_end, s.word_timings,
		       a.page_number, su.name_ar, su.name_en
		FROM ayahs a
		JOIN surahs su ON su.number = a.surah_number
		LEFT JOIN translations t ON t.ayah_id = a.id AND t.language_code = $2
		LEFT JOIN ayah_audio_sync s ON s.ayah_id = a.id AND s.reciter_id = $3
		WHERE a.page_number = $1
		ORDER BY a.surah_number, a.number_in_surah`, page, lang, reciterID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	ayahs := []domain.Ayah{}
	for rows.Next() {
		var a domain.Ayah
		var timingsJSON []byte
		if err := rows.Scan(&a.ID, &a.SurahNumber, &a.NumberInSurah, &a.TextAr, &a.TextEn, &a.Translation, &a.JuzNumber,
			&a.AudioTimestampStart, &a.AudioTimestampEnd, &timingsJSON, &a.PageNumber, &a.SurahNameAr, &a.SurahNameEn); err != nil {
			return nil, err
		}
		if timingsJSON != nil && json.Unmarshal(timingsJSON, &a.WordTimings) != nil {
			a.WordTimings = []interface{}{}
		}
		ayahs = append(ayahs, a)
	}
	return ayahs, rows.Err()
}

func (r *quranRepository) GetAyahsByJuz(juzNumber int, lang string, reciterID int) ([]domain.Ayah, error) {
	if lang == "" {
		lang = "en"
	}
	query := `
		SELECT a.id, a.surah_number, a.number_in_surah, a.text_ar, a.text_en, 
		       COALESCE(t.translation_text, a.text_en) as translation,
		       a.juz_number, 
		       s.timestamp_start, s.timestamp_end, s.word_timings 
		FROM ayahs a
		LEFT JOIN translations t ON t.ayah_id = a.id AND t.language_code = $2
		LEFT JOIN ayah_audio_sync s ON s.ayah_id = a.id AND s.reciter_id = $3
		WHERE a.juz_number = $1 
		ORDER BY a.surah_number, a.number_in_surah`

	return r.queryAyahs(query, juzNumber, lang, reciterID)
}

func (r *quranRepository) GetJuzList() ([]domain.Juz, error) {
	query := `
		SELECT DISTINCT ON (juz_number) 
			juz_number, s.name_en, surah_number, number_in_surah 
		FROM ayahs a
		JOIN surahs s ON s.number = a.surah_number
		ORDER BY juz_number, surah_number, number_in_surah`

	rows, err := r.db.Query(query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var juzs []domain.Juz
	for rows.Next() {
		var j domain.Juz
		if err := rows.Scan(&j.Number, &j.StartSurah, &j.SurahNumber, &j.AyahNumber); err != nil {
			return nil, err
		}
		juzs = append(juzs, j)
	}
	return juzs, rows.Err()
}

// ToggleBookmark removes the bookmark if it exists, else adds it, and reports
// whether it is now set.
func (r *quranRepository) ToggleBookmark(userID, entityType, entityID string) (bool, error) {
	res, err := r.db.Exec(`DELETE FROM user_bookmarks WHERE user_id = $1 AND entity_type = $2 AND entity_id = $3`, userID, entityType, entityID)
	if err != nil {
		return false, err
	}
	if n, err := res.RowsAffected(); err != nil || n > 0 {
		return false, err
	}
	_, err = r.db.Exec(`INSERT INTO user_bookmarks (user_id, entity_type, entity_id) VALUES ($1, $2, $3)
		ON CONFLICT DO NOTHING`, userID, entityType, entityID)
	return err == nil, err
}

// GetBookmarks lists the user's bookmarks, newest first, with the surah names
// and the ayah text. The CASE keeps malformed old ids from failing the cast.
func (r *quranRepository) GetBookmarks(userID string) ([]domain.Bookmark, error) {
	bookmarks := []domain.Bookmark{}
	err := r.db.Select(&bookmarks, `
		SELECT b.entity_type, b.entity_id, b.created_at,
		       s.number AS surah_number, s.name_en, s.name_ar,
		       COALESCE(a.number_in_surah, 0) AS ayah_number, COALESCE(a.text_ar, '') AS text_ar
		FROM user_bookmarks b
		JOIN surahs s ON s.number = CASE WHEN b.entity_id ~ '^[0-9]+(:[0-9]+)?$'
		                                 THEN split_part(b.entity_id, ':', 1)::int END
		LEFT JOIN ayahs a ON b.entity_type = 'ayah' AND a.surah_number = s.number
		     AND a.number_in_surah = CASE WHEN b.entity_id ~ '^[0-9]+:[0-9]+$'
		                                  THEN split_part(b.entity_id, ':', 2)::int END
		WHERE b.user_id = $1
		ORDER BY b.created_at DESC`, userID)
	return bookmarks, err
}

// GetNotes lists the user's verse notes in Quran order, with the surah names and the verse text.
func (r *quranRepository) GetNotes(userID string) ([]domain.AyahNote, error) {
	notes := []domain.AyahNote{}
	err := r.db.Select(&notes, `
		SELECT n.surah_number, n.ayah_number, n.note, n.updated_at,
		       s.name_en, s.name_ar, COALESCE(a.text_ar, '') AS text_ar
		FROM ayah_notes n
		JOIN surahs s ON s.number = n.surah_number
		LEFT JOIN ayahs a ON a.surah_number = n.surah_number AND a.number_in_surah = n.ayah_number
		WHERE n.user_id = $1
		ORDER BY n.surah_number, n.ayah_number`, userID)
	return notes, err
}

// SetNote saves a note ("" deletes it). Reports false when the verse doesn't exist.
func (r *quranRepository) SetNote(userID string, surah, ayah int, note string) (bool, error) {
	if note == "" {
		_, err := r.db.Exec(`DELETE FROM ayah_notes WHERE user_id = $1 AND surah_number = $2 AND ayah_number = $3`, userID, surah, ayah)
		return true, err
	}
	res, err := r.db.Exec(`
		INSERT INTO ayah_notes (user_id, surah_number, ayah_number, note)
		SELECT $1, $2, $3, $4
		WHERE EXISTS (SELECT 1 FROM ayahs WHERE surah_number = $2 AND number_in_surah = $3)
		ON CONFLICT (user_id, surah_number, ayah_number)
		DO UPDATE SET note = EXCLUDED.note, updated_at = CURRENT_TIMESTAMP`, userID, surah, ayah, note)
	if err != nil {
		return false, err
	}
	n, err := res.RowsAffected()
	return n > 0, err
}

func (r *quranRepository) CreateSurah(s *domain.Surah) error {
	query := `INSERT INTO surahs (number, name_ar, name_en, revelation_type, ayahs_count) VALUES ($1, $2, $3, $4, $5)`
	_, err := r.db.Exec(query, s.Number, s.NameAr, s.NameEn, s.RevelationType, s.AyahsCount)
	return err
}

func (r *quranRepository) UpdateSurah(s *domain.Surah) error {
	query := `UPDATE surahs SET name_ar = $2, name_en = $3, revelation_type = $4, ayahs_count = $5 WHERE number = $1`
	_, err := r.db.Exec(query, s.Number, s.NameAr, s.NameEn, s.RevelationType, s.AyahsCount)
	return err
}

func (r *quranRepository) DeleteSurah(number int) error {
	_, err := r.db.Exec("DELETE FROM surahs WHERE number = $1", number)
	return err
}

func (r *quranRepository) CreateAyah(a *domain.Ayah) error {
	query := `INSERT INTO ayahs (surah_number, number_in_surah, text_ar, text_en, juz_number) VALUES ($1, $2, $3, $4, $5) RETURNING id`
	return r.db.QueryRow(query, a.SurahNumber, a.NumberInSurah, a.TextAr, a.TextEn, a.JuzNumber).Scan(&a.ID)
}

func (r *quranRepository) UpdateAyah(a *domain.Ayah) error {
	query := `UPDATE ayahs SET text_ar = $1, text_en = $2, juz_number = $3 WHERE id = $4`
	_, err := r.db.Exec(query, a.TextAr, a.TextEn, a.JuzNumber, a.ID)
	return err
}

func (r *quranRepository) DeleteAyah(id int) error {
	_, err := r.db.Exec("DELETE FROM ayahs WHERE id = $1", id)
	return err
}

func (r *quranRepository) GetProgress(userID string) (*domain.QuranProgress, error) {
	var p domain.QuranProgress
	query := `SELECT user_id, surah_number, ayah_number, juz_number, audio_position, updated_at FROM user_quran_progress WHERE user_id = $1`
	err := r.db.QueryRow(query, userID).Scan(&p.UserID, &p.SurahNumber, &p.AyahNumber, &p.JuzNumber, &p.AudioPosition, &p.UpdatedAt)
	if err == sql.ErrNoRows {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &p, nil
}

func (r *quranRepository) UpdateProgress(p *domain.QuranProgress) error {
	query := `
		INSERT INTO user_quran_progress (user_id, surah_number, ayah_number, juz_number, audio_position, updated_at)
		VALUES ($1, $2, $3, $4, $5, NOW())
		ON CONFLICT (user_id) DO UPDATE SET
			surah_number = EXCLUDED.surah_number,
			ayah_number = EXCLUDED.ayah_number,
			juz_number = EXCLUDED.juz_number,
			audio_position = EXCLUDED.audio_position,
			updated_at = NOW()`
	_, err := r.db.Exec(query, p.UserID, p.SurahNumber, p.AyahNumber, p.JuzNumber, p.AudioPosition)
	return err
}

func (r *quranRepository) GetLanguageStats() ([]domain.LanguageStat, error) {
	rows, err := r.db.Query("SELECT language_code, count(*) FROM translations GROUP BY language_code")
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var stats []domain.LanguageStat
	for rows.Next() {
		var s domain.LanguageStat
		if err := rows.Scan(&s.LanguageCode, &s.Count); err != nil {
			return nil, err
		}
		stats = append(stats, s)
	}
	return stats, rows.Err()
}

// queryAyahs runs an ayah query (with optional audio sync columns) and decodes the rows.
// A malformed word_timings value is logged and replaced by an empty list rather than failing the page.
func (r *quranRepository) queryAyahs(query string, args ...interface{}) ([]domain.Ayah, error) {
	rows, err := r.db.Query(query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var ayahs []domain.Ayah
	for rows.Next() {
		var a domain.Ayah
		var timingsJSON []byte
		if err := rows.Scan(&a.ID, &a.SurahNumber, &a.NumberInSurah, &a.TextAr, &a.TextEn, &a.Translation, &a.JuzNumber, &a.AudioTimestampStart, &a.AudioTimestampEnd, &timingsJSON); err != nil {
			return nil, err
		}
		if timingsJSON != nil {
			if err := json.Unmarshal(timingsJSON, &a.WordTimings); err != nil {
				logger.Warn().Err(err).Int("ayah", a.ID).Msg("invalid word_timings JSON")
				a.WordTimings = []interface{}{}
			}
		}
		ayahs = append(ayahs, a)
	}
	return ayahs, rows.Err()
}
