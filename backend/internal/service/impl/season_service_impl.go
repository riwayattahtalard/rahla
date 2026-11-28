package impl

import (
	"strings"
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/service"
)

type seasonService struct {
	repo domain.SeasonRepository
	now  func() time.Time
}

func NewSeasonService(repo domain.SeasonRepository) service.SeasonService {
	return &seasonService{repo: repo, now: time.Now}
}

// The app only needs the month starts around today: the one in force and
// the next ones already announced.
const monthStartsLookback = 400 * 24 * time.Hour

// At most this many announcements per fetch: the app shows each one as a
// notification, a backlog must not flood the phone.
const announcementsPerFetch = 5

func (s *seasonService) Calendar(country string) (*service.SeasonCalendar, error) {
	code, ok := domain.NormalizeCountry(country, false)
	if !ok {
		code = "" // unknown country: the "*" entries only
	}
	starts, err := s.repo.MonthStarts(code, s.now().Add(-monthStartsLookback))
	if err != nil {
		return nil, err
	}
	cal := &service.SeasonCalendar{CountryCode: code, MonthStarts: starts}
	if code != "" {
		if cal.ZakatFitr, err = s.repo.ZakatFitr(code); err != nil {
			return nil, err
		}
	}
	return cal, nil
}

func (s *seasonService) Announcements(country, lang string, afterID int) ([]domain.Announcement, error) {
	code, ok := domain.NormalizeCountry(country, false)
	if !ok {
		code = ""
	}
	if !domain.ValidAnnouncementLang(lang) {
		lang = ""
	}
	if afterID < 0 {
		afterID = 0
	}
	return s.repo.ActiveAnnouncements(code, lang, afterID, s.now(), announcementsPerFetch)
}

func (s *seasonService) AdminMonthStarts() ([]domain.HijriMonthStart, error) {
	return s.repo.AllMonthStarts()
}

func (s *seasonService) SetMonthStart(m *domain.HijriMonthStart) error {
	code, ok := domain.NormalizeCountry(m.CountryCode, true)
	if !ok {
		return apperror.Validation("country_code must be two letters (FR, TN…) or *")
	}
	if m.HijriMonth < 1 || m.HijriMonth > 12 || m.HijriYear < 1400 || m.HijriYear > 1600 {
		return apperror.Validation("invalid hijri year or month")
	}
	on, ok := domain.ParseDay(m.StartsOn)
	if !ok {
		return apperror.Validation("starts_on must be YYYY-MM-DD")
	}
	if !domain.MonthStartPlausible(m.HijriYear, m.HijriMonth, on) {
		return apperror.Validation("this date is too far from the calculated start of that month: check the year and the month")
	}
	m.CountryCode = code
	m.StartsOn = on.Format("2006-01-02")
	m.Note = strings.TrimSpace(m.Note)
	if len(m.Note) > 300 {
		return apperror.Validation("note is too long (300 characters max)")
	}
	return s.repo.UpsertMonthStart(m)
}

func (s *seasonService) DeleteMonthStart(country string, year, month int) error {
	code, ok := domain.NormalizeCountry(country, true)
	if !ok {
		return apperror.Validation("invalid country_code")
	}
	return s.repo.DeleteMonthStart(code, year, month)
}

func (s *seasonService) AdminZakatFitr() ([]domain.ZakatFitr, error) {
	return s.repo.AllZakatFitr()
}

func (s *seasonService) SetZakatFitr(z *domain.ZakatFitr) error {
	code, ok := domain.NormalizeCountry(z.CountryCode, false)
	if !ok {
		return apperror.Validation("country_code must be two letters (FR, TN…)")
	}
	z.Currency = strings.ToUpper(strings.TrimSpace(z.Currency))
	if !domain.ValidCurrency(z.Currency) {
		return apperror.Validation("currency must be a 3-letter code (EUR, TND…)")
	}
	if z.Amount <= 0 || z.Amount > 100000 {
		return apperror.Validation("amount must be positive")
	}
	z.Source = strings.TrimSpace(z.Source)
	if z.Source == "" {
		return apperror.Validation("source is required: who fixed this amount")
	}
	if len(z.Source) > 300 {
		return apperror.Validation("source is too long (300 characters max)")
	}
	z.CountryCode = code
	return s.repo.UpsertZakatFitr(z)
}

func (s *seasonService) DeleteZakatFitr(country string) error {
	code, ok := domain.NormalizeCountry(country, false)
	if !ok {
		return apperror.Validation("invalid country_code")
	}
	return s.repo.DeleteZakatFitr(code)
}

func (s *seasonService) AdminAnnouncements() ([]domain.Announcement, error) {
	return s.repo.ListAnnouncements(100)
}

func (s *seasonService) CreateAnnouncement(a *domain.Announcement, createdBy string) error {
	a.Title = strings.TrimSpace(a.Title)
	a.Body = strings.TrimSpace(a.Body)
	if a.Title == "" || len([]rune(a.Title)) > 120 {
		return apperror.Validation("title is required (120 characters max)")
	}
	if len([]rune(a.Body)) > 500 {
		return apperror.Validation("body is too long (500 characters max)")
	}
	a.Lang = strings.ToLower(strings.TrimSpace(a.Lang))
	if !domain.ValidAnnouncementLang(a.Lang) {
		return apperror.Validation("lang must be en, fr, ar or empty")
	}
	if a.CountryCode != "" {
		code, ok := domain.NormalizeCountry(a.CountryCode, false)
		if !ok {
			return apperror.Validation("country_code must be two letters or empty")
		}
		a.CountryCode = code
	}
	if a.StartsAt.IsZero() {
		a.StartsAt = s.now()
	}
	if a.EndsAt != nil && !a.EndsAt.After(a.StartsAt) {
		return apperror.Validation("ends_at must be after starts_at")
	}
	return s.repo.CreateAnnouncement(a, createdBy)
}

func (s *seasonService) DeleteAnnouncement(id int) error {
	return s.repo.DeleteAnnouncement(id)
}
