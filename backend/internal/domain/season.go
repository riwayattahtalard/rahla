package domain

import (
	"regexp"
	"strings"
	"time"
)

// HijriMonthStart is the day a Hijri month begins in a country, as its
// authority announced it. CountryCode "*" applies to every country without
// an entry of its own.
type HijriMonthStart struct {
	CountryCode string    `json:"country_code" db:"country_code"`
	HijriYear   int       `json:"hijri_year" db:"hijri_year"`
	HijriMonth  int       `json:"hijri_month" db:"hijri_month"`
	StartsOn    string    `json:"starts_on" db:"starts_on"` // YYYY-MM-DD
	Note        string    `json:"note" db:"note"`
	UpdatedAt   time.Time `json:"updated_at" db:"updated_at"`
}

// ZakatFitr is the amount per person fixed by a country's authority.
type ZakatFitr struct {
	CountryCode string    `json:"country_code" db:"country_code"`
	Amount      float64   `json:"amount" db:"amount"`
	Currency    string    `json:"currency" db:"currency"`
	Source      string    `json:"source" db:"source"`
	HijriYear   int       `json:"hijri_year" db:"hijri_year"`
	UpdatedAt   time.Time `json:"updated_at" db:"updated_at"`
}

// Announcement is a message from the team, shown by the app as a
// notification. Empty Lang / CountryCode: for everyone.
type Announcement struct {
	ID          int        `json:"id" db:"id"`
	Title       string     `json:"title" db:"title"`
	Body        string     `json:"body" db:"body"`
	Lang        string     `json:"lang" db:"lang"`
	CountryCode string     `json:"country_code" db:"country_code"`
	StartsAt    time.Time  `json:"starts_at" db:"starts_at"`
	EndsAt      *time.Time `json:"ends_at" db:"ends_at"`
	CreatedAt   time.Time  `json:"created_at" db:"created_at"`
}

// AllCountries is the CountryCode of a month start that applies everywhere.
const AllCountries = "*"

var (
	countryCode  = regexp.MustCompile(`^[A-Z]{2}$`)
	currencyCode = regexp.MustCompile(`^[A-Z]{3}$`)
)

// NormalizeCountry upper-cases a country code; ok is false unless it is two
// letters (or "*" when allowAll).
func NormalizeCountry(code string, allowAll bool) (string, bool) {
	c := strings.ToUpper(strings.TrimSpace(code))
	if allowAll && c == AllCountries {
		return c, true
	}
	return c, countryCode.MatchString(c)
}

// ValidCurrency reports whether c is an ISO 4217 style code (EUR, TND…).
func ValidCurrency(c string) bool { return currencyCode.MatchString(c) }

// ParseDay reads a YYYY-MM-DD date.
func ParseDay(s string) (time.Time, bool) {
	t, err := time.Parse("2006-01-02", strings.TrimSpace(s))
	return t, err == nil
}

// Announcement languages the app speaks ("" = all).
var announcementLangs = map[string]bool{"": true, "en": true, "fr": true, "ar": true}

func ValidAnnouncementLang(l string) bool { return announcementLangs[l] }

type SeasonRepository interface {
	// MonthStarts: the entries of `country` and of "*" starting on or after `since`.
	MonthStarts(country string, since time.Time) ([]HijriMonthStart, error)
	AllMonthStarts() ([]HijriMonthStart, error)
	UpsertMonthStart(m *HijriMonthStart) error
	DeleteMonthStart(country string, year, month int) error

	ZakatFitr(country string) (*ZakatFitr, error) // nil, nil when none
	AllZakatFitr() ([]ZakatFitr, error)
	UpsertZakatFitr(z *ZakatFitr) error
	DeleteZakatFitr(country string) error

	// ActiveAnnouncements: started, not ended, id > afterID, for this
	// country/lang (or everyone), oldest first.
	ActiveAnnouncements(country, lang string, afterID int, now time.Time, limit int) ([]Announcement, error)
	ListAnnouncements(limit int) ([]Announcement, error)
	CreateAnnouncement(a *Announcement, createdBy string) error
	DeleteAnnouncement(id int) error
}
