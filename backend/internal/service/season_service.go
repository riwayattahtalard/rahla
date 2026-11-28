package service

import "github.com/SafraouOussema/quarn-backend/internal/domain"

// SeasonCalendar is what the app needs for a country: the recent and coming
// month starts (its own and the "*" ones) and its zakat al-fitr amount.
type SeasonCalendar struct {
	CountryCode string                   `json:"country_code"`
	MonthStarts []domain.HijriMonthStart `json:"month_starts"`
	ZakatFitr   *domain.ZakatFitr        `json:"zakat_fitr"`
}

// SeasonService serves what varies by country during Ramadan and the
// team's announcements (the app's own push).
type SeasonService interface {
	Calendar(country string) (*SeasonCalendar, error)
	Announcements(country, lang string, afterID int) ([]domain.Announcement, error)

	AdminMonthStarts() ([]domain.HijriMonthStart, error)
	SetMonthStart(m *domain.HijriMonthStart) error
	DeleteMonthStart(country string, year, month int) error
	AdminZakatFitr() ([]domain.ZakatFitr, error)
	SetZakatFitr(z *domain.ZakatFitr) error
	DeleteZakatFitr(country string) error
	AdminAnnouncements() ([]domain.Announcement, error)
	CreateAnnouncement(a *domain.Announcement, createdBy string) error
	DeleteAnnouncement(id int) error
}

// CircleKhatmService runs the khatms shared by a circle's members.
type CircleKhatmService interface {
	List(circleID, userID string) ([]domain.CircleKhatm, error)
	Create(circleID, userID, title string) (*domain.CircleKhatm, error)
	Delete(circleID string, khatmID int, userID string) error
	Claim(circleID string, khatmID, juz int, userID string) (*domain.CircleKhatm, error)
	Release(circleID string, khatmID, juz int, userID string) (*domain.CircleKhatm, error)
	SetDone(circleID string, khatmID, juz int, userID string, done bool) (*domain.CircleKhatm, error)
}
