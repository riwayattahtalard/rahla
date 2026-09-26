package domain

import "time"

// Structure of the Madani mushaf the app follows.
const (
	TotalMushafPages = 604
	TotalSurahs      = 114
	TotalJuz         = 30
)

type KhatmPlan struct {
	ID          int        `json:"id" db:"id"`
	UserID      string     `json:"-" db:"user_id"`
	Days        int        `json:"days" db:"days"`
	StartDate   time.Time  `json:"start_date" db:"start_date"`
	IsActive    bool       `json:"is_active" db:"is_active"`
	CompletedAt *time.Time `json:"completed_at" db:"completed_at"`
}

// AyahRef points at one ayah, with its surah name for display.
type AyahRef struct {
	SurahNumber int    `json:"surah_number" db:"surah_number"`
	AyahNumber  int    `json:"ayah_number" db:"number_in_surah"`
	SurahNameEn string `json:"surah_name_en" db:"name_en"`
	SurahNameAr string `json:"surah_name_ar" db:"name_ar"`
}

// KhatmPortion is one day's reading.
type KhatmPortion struct {
	DayIndex int       `json:"day_index"` // 0-based
	Date     time.Time `json:"date"`
	FromPage int       `json:"from_page"`
	ToPage   int       `json:"to_page"`
	Done     bool      `json:"done"`
	Start    *AyahRef  `json:"start,omitempty"`
	End      *AyahRef  `json:"end,omitempty"`
}

type KhatmStatus struct {
	Plan      KhatmPlan      `json:"plan"`
	TodayIdx  int            `json:"today_index"` // may exceed days-1 when overdue
	DoneCount int            `json:"done_count"`
	Behind    int            `json:"behind"` // portions due by today but not done
	Portions  []KhatmPortion `json:"portions"`
}

// PortionPages splits the mushaf evenly: day i (0-based) reads pages
// [from, to]. Every page is read exactly once across the plan.
func PortionPages(day, days int) (from, to int) {
	from = day*TotalMushafPages/days + 1
	to = (day + 1) * TotalMushafPages / days
	return
}

type KhatmRepository interface {
	Active(userID string) (*KhatmPlan, error) // nil, nil when none
	Create(userID string, days int, start time.Time) (*KhatmPlan, error)
	Deactivate(userID string) error
	DoneDays(planID int) (map[int]bool, error)
	SetDone(planID, day int, done bool) error
	Complete(planID int) error
	PageBounds(fromPage, toPage int) (start, end *AyahRef, err error)
}
