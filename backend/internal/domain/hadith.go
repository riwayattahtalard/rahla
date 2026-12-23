package domain

// HadithCollection is a book of hadiths (an-Nawawi's forty, a Sahih...),
// with the source it was imported from and that source's licence.
type HadithCollection struct {
	Slug       string `json:"slug" db:"slug"`
	NameAr     string `json:"name_ar" db:"name_ar"`
	NameEn     string `json:"name_en" db:"name_en"`
	NameFr     string `json:"name_fr" db:"name_fr"`
	Source     string `json:"source" db:"source"`
	Licence    string `json:"licence" db:"licence"`
	Published  bool   `json:"published" db:"published"`
	OrderIndex int    `json:"order_index" db:"order_index"`
	Count      int    `json:"count" db:"count"`
}

// Hadith is one hadith; Text is the translation in the requested language
// (empty when the collection has none in it: the app shows the Arabic).
type Hadith struct {
	ID             int    `json:"id" db:"id"`
	CollectionSlug string `json:"collection" db:"collection_slug"`
	Number         int    `json:"number" db:"number"`
	Chapter        string `json:"chapter" db:"chapter"`
	TextAr         string `json:"text_ar" db:"text_ar"`
	Text           string `json:"text" db:"text"`
	Grade          string `json:"grade" db:"grade"`
	Reference      string `json:"reference" db:"reference"`
	// Set on lists that mix collections (today, search).
	CollectionNameAr string `json:"collection_name_ar,omitempty" db:"collection_name_ar"`
	CollectionNameEn string `json:"collection_name_en,omitempty" db:"collection_name_en"`
	CollectionNameFr string `json:"collection_name_fr,omitempty" db:"collection_name_fr"`
}

type HadithRepository interface {
	// Collections, with their number of hadiths; publishedOnly for the app.
	Collections(publishedOnly bool) ([]HadithCollection, error)
	// Collection: nil, nil when it doesn't exist.
	Collection(slug string) (*HadithCollection, error)
	// Page of a published collection, in order.
	Hadiths(slug, lang string, offset, limit int) ([]Hadith, error)
	// CountPublished: hadiths in published collections.
	CountPublished() (int, error)
	// NthPublished: the n-th (0-based) hadith of the published collections,
	// in a fixed order: the hadith of the day.
	NthPublished(n int, lang string) (*Hadith, error)
	// Search the published collections (Arabic without diacritics, or the translation).
	Search(q, lang string, limit int) ([]Hadith, error)
	SetPublished(slug string, published bool) (bool, error)
}
