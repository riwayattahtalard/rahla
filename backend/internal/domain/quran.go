package domain

import (
	"encoding/json"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"
)

type Surah struct {
	Number         int    `json:"number" db:"number"`
	NameAr         string `json:"name_ar" db:"name_ar"`
	NameEn         string `json:"name_en" db:"name_en"`
	RevelationType string `json:"revelation_type" db:"revelation_type"`
	AyahsCount     int    `json:"ayahs_count" db:"ayahs_count"`
}

type Ayah struct {
	ID                  int         `json:"id" db:"id"`
	SurahNumber         int         `json:"surah_number" db:"surah_number"`
	NumberInSurah       int         `json:"number_in_surah" db:"number_in_surah"`
	TextAr              string      `json:"text_ar" db:"text_ar"`
	TextEn              string      `json:"text_en" db:"text_en"`
	Translation         string      `json:"translation" db:"translation"`
	JuzNumber           int         `json:"juz_number" db:"juz_number"`
	AudioTimestampStart *int        `json:"audio_timestamp_start" db:"audio_timestamp_start"`
	AudioTimestampEnd   *int        `json:"audio_timestamp_end" db:"audio_timestamp_end"`
	WordTimings         interface{} `json:"word_timings" db:"word_timings"`
	// Set by page queries (mushaf mode) only.
	PageNumber  int    `json:"page_number,omitempty" db:"page_number"`
	SurahNameAr string `json:"surah_name_ar,omitempty" db:"surah_name_ar"`
	SurahNameEn string `json:"surah_name_en,omitempty" db:"surah_name_en"`
}

// QuranWord is one word of an ayah with its meaning (word-by-word mode).
type QuranWord struct {
	Position        int    `json:"position" db:"position"`
	Text            string `json:"text" db:"text_uthmani"`
	Translation     string `json:"translation" db:"translation_en"`
	Transliteration string `json:"transliteration" db:"transliteration"`
}

type Juz struct {
	Number      int    `json:"number"`
	StartSurah  string `json:"start_surah"`
	SurahNumber int    `json:"surah_number"`
	AyahNumber  int    `json:"ayah_number"`
}

type Bookmark struct {
	EntityType string    `json:"entity_type" db:"entity_type"` // 'surah', 'ayah'
	EntityID   string    `json:"entity_id" db:"entity_id"`     // "36" or "2:255"
	CreatedAt  time.Time `json:"created_at" db:"created_at"`
	// What the list shows, joined from the Quran text.
	SurahNumber int    `json:"surah_number" db:"surah_number"`
	AyahNumber  int    `json:"ayah_number" db:"ayah_number"` // 0 for a surah bookmark
	SurahNameEn string `json:"surah_name_en" db:"name_en"`
	SurahNameAr string `json:"surah_name_ar" db:"name_ar"`
	TextAr      string `json:"text_ar" db:"text_ar"`
}

// ValidBookmark checks a bookmark reference: a surah ("36") or an ayah ("2:255").
func ValidBookmark(entityType, entityID string) bool {
	parts := strings.Split(entityID, ":")
	num := func(s string, max int) bool {
		n, err := strconv.Atoi(s)
		return err == nil && n >= 1 && n <= max && strconv.Itoa(n) == s
	}
	switch entityType {
	case "surah":
		return len(parts) == 1 && num(parts[0], TotalSurahs)
	case "ayah":
		return len(parts) == 2 && num(parts[0], TotalSurahs) && num(parts[1], 286)
	}
	return false
}

// AyahNote is a personal note on a verse, with what the list shows.
type AyahNote struct {
	SurahNumber int       `json:"surah_number" db:"surah_number"`
	AyahNumber  int       `json:"ayah_number" db:"ayah_number"`
	Note        string    `json:"note" db:"note"`
	UpdatedAt   time.Time `json:"updated_at" db:"updated_at"`
	SurahNameEn string    `json:"surah_name_en" db:"name_en"`
	SurahNameAr string    `json:"surah_name_ar" db:"name_ar"`
	TextAr      string    `json:"text_ar" db:"text_ar"`
}

// MaxNoteLength is the longest note on a verse, in characters.
const MaxNoteLength = 2000

// CleanNote trims a note and checks its length; "" means delete the note.
func CleanNote(note string) (string, bool) {
	note = strings.TrimSpace(note)
	return note, utf8.RuneCountInString(note) <= MaxNoteLength
}

type QuranProgress struct {
	UserID        string `json:"user_id"`
	SurahNumber   int    `json:"surah_number"`
	AyahNumber    int    `json:"ayah_number"`
	JuzNumber     int    `json:"juz_number"`
	AudioPosition int    `json:"audio_position"`
	UpdatedAt     string `json:"updated_at"`
}

type LanguageStat struct {
	LanguageCode string `json:"language_code"`
	Count        int    `json:"count"`
}

type QuranRepository interface {
	GetSurahs() ([]Surah, error)
	GetAyahsBySurah(surahNumber int, lang string, reciterID int) ([]Ayah, error)
	GetAyahsByJuz(juzNumber int, lang string, reciterID int) ([]Ayah, error)
	GetAyahsByPage(page int, lang string, reciterID int) ([]Ayah, error)
	GetWords(surah, ayah int) ([]QuranWord, error)
	// GetSurahWords: every ayah's words (index 0 = ayah 1), to keep offline.
	GetSurahWords(surah int) ([][]QuranWord, error)
	// AyahCount: the number of ayahs of a surah in the text (0 when unknown).
	AyahCount(surah int) (int, error)
	// GetTajweed: verse number -> its tajweed spans, for the verses of the
	// surah whose text is still the one the spans were computed on.
	GetTajweed(surah int) (map[int]json.RawMessage, error)
	GetJuzList() ([]Juz, error)
	ToggleBookmark(userID, entityType, entityID string) (bool, error)
	GetBookmarks(userID string) ([]Bookmark, error)
	GetNotes(userID string) ([]AyahNote, error)
	// SetNote saves (or with "" deletes) a note; false when the verse doesn't exist.
	SetNote(userID string, surah, ayah int, note string) (bool, error)
	GetProgress(userID string) (*QuranProgress, error)
	UpdateProgress(p *QuranProgress) error
	GetLanguageStats() ([]LanguageStat, error)

	// Admin CRUD
	CreateSurah(s *Surah) error
	UpdateSurah(s *Surah) error
	DeleteSurah(number int) error
	CreateAyah(a *Ayah) error
	UpdateAyah(a *Ayah) error
	DeleteAyah(id int) error
}
