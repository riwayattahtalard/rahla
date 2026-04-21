package domain

type Surah struct {
	Number         int    `json:"number" db:"number"`
	NameAr         string `json:"name_ar" db:"name_ar"`
	NameEn         string `json:"name_en" db:"name_en"`
	RevelationType string `json:"revelation_type" db:"revelation_type"`
	AyahsCount     int    `json:"ayahs_count" db:"ayahs_count"`
}

type Ayah struct {
	ID                  int    `json:"id" db:"id"`
	SurahNumber         int    `json:"surah_number" db:"surah_number"`
	NumberInSurah       int    `json:"number_in_surah" db:"number_in_surah"`
	TextAr              string `json:"text_ar" db:"text_ar"`
	TextEn              string `json:"text_en" db:"text_en"`
	JuzNumber           int    `json:"juz_number" db:"juz_number"`
	AudioTimestampStart int    `json:"audio_timestamp_start" db:"audio_timestamp_start"`
	AudioTimestampEnd   int    `json:"audio_timestamp_end" db:"audio_timestamp_end"`
}

type Juz struct {
	Number      int    `json:"number"`
	StartSurah  string `json:"start_surah"`
	SurahNumber int    `json:"surah_number"`
	AyahNumber  int    `json:"ayah_number"`
}

type Bookmark struct {
	UserID     string `json:"user_id"`
	EntityType string `json:"entity_type"` // 'surah', 'ayah'
	EntityID   string `json:"entity_id"`
}

type QuranRepository interface {
	GetSurahs() ([]Surah, error)
	GetAyahsBySurah(surahNumber int) ([]Ayah, error)
	GetAyahsByJuz(juzNumber int) ([]Ayah, error)
	GetJuzList() ([]Juz, error)
	ToggleBookmark(userID, entityType, entityID string) (bool, error)
	GetBookmarks(userID string) ([]Bookmark, error)

	// Admin CRUD
	CreateSurah(s *Surah) error
	UpdateSurah(s *Surah) error
	DeleteSurah(number int) error
	CreateAyah(a *Ayah) error
	UpdateAyah(a *Ayah) error
	DeleteAyah(id int) error
}

type QuranUseCase interface {
	GetAllSurahs() ([]Surah, error)
	GetSurahContent(number int) ([]Ayah, error)
	GetJuzContent(number int) ([]Ayah, error)
	GetJuzList() ([]Juz, error)
	ToggleBookmark(userID, entityType, entityID string) (bool, error)
	GetBookmarks(userID string) ([]Bookmark, error)

	// Admin CRUD
	AddSurah(s *Surah) error
	UpdateSurah(s *Surah) error
	DeleteSurah(number int) error
	AddAyah(a *Ayah) error
	UpdateAyah(a *Ayah) error
	DeleteAyah(id int) error
}
