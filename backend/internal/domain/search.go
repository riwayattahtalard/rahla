package domain

type SearchResult struct {
	Type     string                 `json:"type"` // 'surah', 'ayah', 'azkar'
	ID       string                 `json:"id"`
	TitleAr  string                 `json:"title_ar"`
	TitleEn  string                 `json:"title_en"`
	Snippet  string                 `json:"snippet"`
	Metadata map[string]interface{} `json:"metadata"`
}

type SearchRepository interface {
	// GlobalSearch looks up surahs, azkar and ayahs; lang picks the
	// translation searched and shown for ayahs.
	GlobalSearch(query, lang string) ([]SearchResult, error)
}
