package postgres

import (
	"database/sql"
	"encoding/json"
	"log"

	"github.com/jmoiron/sqlx"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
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
	return surahs, nil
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
	
	rows, err := r.db.Query(query, surahNumber, lang, reciterID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var ayahs []domain.Ayah
	for rows.Next() {
		var a domain.Ayah
		var timingsJSON []byte
		if err := rows.Scan(&a.ID, &a.SurahNumber, &a.NumberInSurah, &a.TextAr, &a.TextEn, &a.Translation, &a.JuzNumber, &a.AudioTimestampStart, &a.AudioTimestampEnd, &timingsJSON); err != nil {
			log.Printf("[ERROR] GetAyahsBySurah Scan failed: %v", err)
			return nil, err
		}
		if timingsJSON != nil {
			if err := json.Unmarshal(timingsJSON, &a.WordTimings); err != nil {
				log.Printf("[WARN] Invalid word_timings JSON for ayah %d: %v", a.ID, err)
				a.WordTimings = []interface{}{}
			}
		}
		ayahs = append(ayahs, a)
	}
	return ayahs, nil
}

// GetWords returns the words of one ayah with their English meaning.
func (r *quranRepository) GetWords(surah, ayah int) ([]domain.QuranWord, error) {
	words := []domain.QuranWord{}
	err := r.db.Select(&words, `SELECT position, text_uthmani, translation_en, transliteration
		FROM quran_words WHERE surah_number = $1 AND ayah_number = $2 ORDER BY position`, surah, ayah)
	return words, err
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

	rows, err := r.db.Query(query, juzNumber, lang, reciterID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var ayahs []domain.Ayah
	for rows.Next() {
		var a domain.Ayah
		var timingsJSON []byte
		if err := rows.Scan(&a.ID, &a.SurahNumber, &a.NumberInSurah, &a.TextAr, &a.TextEn, &a.Translation, &a.JuzNumber, &a.AudioTimestampStart, &a.AudioTimestampEnd, &timingsJSON); err != nil {
			log.Printf("[ERROR] GetAyahsByJuz Scan failed: %v", err)
			return nil, err
		}
		if timingsJSON != nil {
			if err := json.Unmarshal(timingsJSON, &a.WordTimings); err != nil {
				log.Printf("[WARN] Invalid word_timings JSON for ayah %d: %v", a.ID, err)
				a.WordTimings = []interface{}{}
			}
		}
		ayahs = append(ayahs, a)
	}
	return ayahs, nil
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
	return juzs, nil
}

func (r *quranRepository) ToggleBookmark(userID, entityType, entityID string) (bool, error) {
	// Check if exists
	var exists bool
	err := r.db.QueryRow("SELECT EXISTS(SELECT 1 FROM user_bookmarks WHERE user_id = $1 AND entity_type = $2 AND entity_id = $3)", userID, entityType, entityID).Scan(&exists)
	if err != nil {
		return false, err
	}

	if exists {
		_, err = r.db.Exec("DELETE FROM user_bookmarks WHERE user_id = $1 AND entity_type = $2 AND entity_id = $3", userID, entityType, entityID)
		return false, err
	} else {
		_, err = r.db.Exec("INSERT INTO user_bookmarks (user_id, entity_type, entity_id) VALUES ($1, $2, $3)", userID, entityType, entityID)
		return true, err
	}
}

func (r *quranRepository) GetBookmarks(userID string) ([]domain.Bookmark, error) {
	rows, err := r.db.Query("SELECT user_id, entity_type, entity_id FROM user_bookmarks WHERE user_id = $1", userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var bookmarks []domain.Bookmark
	for rows.Next() {
		var b domain.Bookmark
		if err := rows.Scan(&b.UserID, &b.EntityType, &b.EntityID); err != nil {
			return nil, err
		}
		bookmarks = append(bookmarks, b)
	}
	return bookmarks, nil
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
	return stats, nil
}

