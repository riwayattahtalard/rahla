package models

import "time"

type User struct {
	ID        int       `json:"id"`
	Email     string    `json:"email"`
	Password  string    `json:"-"`
	Name      string    `json:"name"`
	CreatedAt time.Time `json:"created_at"`
}

type AzkarCategory struct {
	ID    string `json:"id"`
	NameEn string `json:"name_en"`
	NameAr string `json:"name_ar"`
	Icon   string `json:"icon"`
}

type AzkarItem struct {
	ID         int    `json:"id"`
	CategoryID string `json:"category_id"`
	TextAr     string `json:"text_ar"`
	TextEn     string `json:"text_en"`
	Reference  string `json:"reference"`
	Count      int    `json:"count"`
}

type Surah struct {
	Number         int    `json:"number"`
	Name           string `json:"name"`
	EnglishName   string `json:"english_name"`
	AyahsCount     int    `json:"ayahs_count"`
	RevelationType string `json:"revelation_type"`
}

type Ayah struct {
	Number       int    `json:"number"`
	Text         string `json:"text"`
	SurahNumber  int    `json:"surah_number"`
	NumberInSurah int    `json:"number_in_surah"`
}
