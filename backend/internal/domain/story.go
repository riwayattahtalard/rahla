package domain

import "strings"

// Stories of the prophets. Content is stored in every app language (ar, en,
// fr); the public API answers in one language, the admin edits all of them.

// StoryLanguages are the languages a story is written in.
var StoryLanguages = []string{"ar", "en", "fr"}

// StoryLang returns lang when stories exist in it, else English.
func StoryLang(lang string) string {
	for _, l := range StoryLanguages {
		if l == lang {
			return l
		}
	}
	return "en"
}

// StoryText chooses the text of lang, falling back to English, then Arabic,
// so a missing translation never shows an empty card.
func StoryText(lang, ar, en, fr string) string {
	var v string
	switch lang {
	case "ar":
		v = ar
	case "fr":
		v = fr
	default:
		v = en
	}
	if strings.TrimSpace(v) != "" {
		return v
	}
	if strings.TrimSpace(en) != "" {
		return en
	}
	return ar
}

// Prophet is a story with all its translations (admin view and storage).
type Prophet struct {
	ID          int      `json:"id" db:"id"`
	Slug        string   `json:"slug" db:"slug"`
	OrderIndex  int      `json:"order_index" db:"order_index"`
	NameAr      string   `json:"name_ar" db:"name_ar"`
	NameEn      string   `json:"name_en" db:"name_en"`
	NameFr      string   `json:"name_fr" db:"name_fr"`
	EpithetAr   string   `json:"epithet_ar" db:"epithet_ar"`
	EpithetEn   string   `json:"epithet_en" db:"epithet_en"`
	EpithetFr   string   `json:"epithet_fr" db:"epithet_fr"`
	SummaryAr   string   `json:"summary_ar" db:"summary_ar"`
	SummaryEn   string   `json:"summary_en" db:"summary_en"`
	SummaryFr   string   `json:"summary_fr" db:"summary_fr"`
	LessonsAr   []string `json:"lessons_ar" db:"-"`
	LessonsEn   []string `json:"lessons_en" db:"-"`
	LessonsFr   []string `json:"lessons_fr" db:"-"`
	ImageURL    string   `json:"image_url" db:"image_url"`
	IsPublished bool     `json:"is_published" db:"is_published"`
	// Read only: set by list queries.
	ChapterCount int `json:"chapter_count" db:"chapter_count"`
}

// ProphetChapter is one chapter of a story with all its translations.
type ProphetChapter struct {
	ID         int    `json:"id" db:"id"`
	ProphetID  int    `json:"prophet_id" db:"prophet_id"`
	OrderIndex int    `json:"order_index" db:"order_index"`
	TitleAr    string `json:"title_ar" db:"title_ar"`
	TitleEn    string `json:"title_en" db:"title_en"`
	TitleFr    string `json:"title_fr" db:"title_fr"`
	BodyAr     string `json:"body_ar" db:"body_ar"`
	BodyEn     string `json:"body_en" db:"body_en"`
	BodyFr     string `json:"body_fr" db:"body_fr"`
	// The Quran passage the chapter retells; nil when it has none.
	SurahNumber *int   `json:"surah_number" db:"surah_number"`
	AyahStart   *int   `json:"ayah_start" db:"ayah_start"`
	AyahEnd     *int   `json:"ayah_end" db:"ayah_end"`
	ImageURL    string `json:"image_url" db:"image_url"`
	AudioURLAr  string `json:"audio_url_ar" db:"audio_url_ar"`
	AudioURLEn  string `json:"audio_url_en" db:"audio_url_en"`
	AudioURLFr  string `json:"audio_url_fr" db:"audio_url_fr"`
	// Read only: joined from surahs.
	SurahNameAr string `json:"surah_name_ar,omitempty" db:"surah_name_ar"`
	SurahNameEn string `json:"surah_name_en,omitempty" db:"surah_name_en"`
}

// StorySummary is a story card, in one language.
type StorySummary struct {
	ID           int    `json:"id"`
	Slug         string `json:"slug"`
	OrderIndex   int    `json:"order_index"`
	Name         string `json:"name"`
	NameAr       string `json:"name_ar"` // always shown, whatever the language
	Epithet      string `json:"epithet"`
	ImageURL     string `json:"image_url"`
	ChapterCount int    `json:"chapter_count"`
}

// Story is a whole story in one language, ready to read and listen to.
type Story struct {
	StorySummary
	Summary  string         `json:"summary"`
	Lessons  []string       `json:"lessons"`
	Chapters []StoryChapter `json:"chapters"`
}

// StoryChapter is one chapter in one language, with its Quran passage.
type StoryChapter struct {
	ID       int    `json:"id"`
	Order    int    `json:"order_index"`
	Title    string `json:"title"`
	Body     string `json:"body"`
	ImageURL string `json:"image_url"`
	// A recorded narration in this language; empty → the app reads Body aloud.
	AudioURL    string      `json:"audio_url"`
	SurahNumber int         `json:"surah_number,omitempty"`
	SurahNameAr string      `json:"surah_name_ar,omitempty"`
	SurahNameEn string      `json:"surah_name_en,omitempty"`
	AyahStart   int         `json:"ayah_start,omitempty"`
	AyahEnd     int         `json:"ayah_end,omitempty"`
	Ayahs       []StoryAyah `json:"ayahs"`
}

// StoryAyah is one verse of a chapter's passage, with the reciter's timing
// inside the full-surah recording.
type StoryAyah struct {
	NumberInSurah       int    `json:"number_in_surah" db:"number_in_surah"`
	TextAr              string `json:"text_ar" db:"text_ar"`
	Translation         string `json:"translation" db:"translation"`
	AudioTimestampStart *int   `json:"audio_timestamp_start" db:"timestamp_start"`
	AudioTimestampEnd   *int   `json:"audio_timestamp_end" db:"timestamp_end"`
}

// Summary localises the story card.
func (p Prophet) Summary(lang string) StorySummary {
	return StorySummary{
		ID: p.ID, Slug: p.Slug, OrderIndex: p.OrderIndex,
		Name:         StoryText(lang, p.NameAr, p.NameEn, p.NameFr),
		NameAr:       p.NameAr,
		Epithet:      StoryText(lang, p.EpithetAr, p.EpithetEn, p.EpithetFr),
		ImageURL:     p.ImageURL,
		ChapterCount: p.ChapterCount,
	}
}

// Lessons returns the lessons in lang, falling back like StoryText.
func (p Prophet) Lessons(lang string) []string {
	var v []string
	switch lang {
	case "ar":
		v = p.LessonsAr
	case "fr":
		v = p.LessonsFr
	default:
		v = p.LessonsEn
	}
	if len(v) == 0 {
		v = p.LessonsEn
	}
	if len(v) == 0 {
		v = p.LessonsAr
	}
	if v == nil {
		return []string{}
	}
	return v
}

// Localize returns the chapter in lang. The chapter's own picture wins over
// the prophet's (fallbackImage). Its passage (Ayahs) is filled by the caller.
func (c ProphetChapter) Localize(lang, fallbackImage string) StoryChapter {
	out := StoryChapter{
		ID: c.ID, Order: c.OrderIndex,
		Title:    StoryText(lang, c.TitleAr, c.TitleEn, c.TitleFr),
		Body:     StoryText(lang, c.BodyAr, c.BodyEn, c.BodyFr),
		ImageURL: c.ImageURL,
		Ayahs:    []StoryAyah{},
	}
	if out.ImageURL == "" {
		out.ImageURL = fallbackImage
	}
	// A recording only counts in its own language, and only when the text is
	// in that language too (not a fallback): it must match what is read.
	if strings.TrimSpace(pickLangExact(lang, c.BodyAr, c.BodyEn, c.BodyFr)) != "" {
		out.AudioURL = pickLangExact(lang, c.AudioURLAr, c.AudioURLEn, c.AudioURLFr)
	}
	if c.SurahNumber != nil && c.AyahStart != nil && c.AyahEnd != nil {
		out.SurahNumber, out.AyahStart, out.AyahEnd = *c.SurahNumber, *c.AyahStart, *c.AyahEnd
		out.SurahNameAr, out.SurahNameEn = c.SurahNameAr, c.SurahNameEn
	}
	return out
}

func pickLangExact(lang, ar, en, fr string) string {
	switch lang {
	case "ar":
		return ar
	case "fr":
		return fr
	}
	return en
}

// Story content limits.
const (
	MaxStoryLessons      = 10
	MaxStoryNameLength   = 80
	MaxStoryTitleLength  = 160
	MaxStoryUploadImage  = 10 << 20
	MaxStoryUploadAudio  = 60 << 20
	MaxStoryPassageAyahs = 40
)

type StoryRepository interface {
	ListProphets(publishedOnly bool) ([]Prophet, error)
	GetProphet(id int) (*Prophet, error)              // nil, nil when not found
	GetProphetBySlug(slug string) (*Prophet, error)   // nil, nil when not found
	Chapters(prophetID int) ([]ProphetChapter, error) // in reading order
	Passage(surah, from, to int, lang string, reciterID int) ([]StoryAyah, error)
	SurahAyahCount(surah int) (int, error) // 0 when the surah is unknown
	CreateProphet(p *Prophet) error
	UpdateProphet(p *Prophet) error
	DeleteProphet(id int) error
	CreateChapter(c *ProphetChapter) error
	UpdateChapter(c *ProphetChapter) error
	DeleteChapter(id int) error
}
