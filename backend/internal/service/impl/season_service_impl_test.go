package impl

import (
	"testing"
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
)

type fakeSeasonRepo struct {
	starts    []domain.HijriMonthStart
	zakat     map[string]domain.ZakatFitr
	ann       []domain.Announcement
	gotFilter [3]any // country, lang, after of the last ActiveAnnouncements
}

func (f *fakeSeasonRepo) MonthStarts(country string, _ time.Time) ([]domain.HijriMonthStart, error) {
	out := []domain.HijriMonthStart{}
	for _, m := range f.starts {
		if m.CountryCode == country || m.CountryCode == domain.AllCountries {
			out = append(out, m)
		}
	}
	return out, nil
}
func (f *fakeSeasonRepo) AllMonthStarts() ([]domain.HijriMonthStart, error) { return f.starts, nil }
func (f *fakeSeasonRepo) UpsertMonthStart(m *domain.HijriMonthStart) error {
	f.starts = append(f.starts, *m)
	return nil
}
func (f *fakeSeasonRepo) DeleteMonthStart(string, int, int) error { return nil }
func (f *fakeSeasonRepo) ZakatFitr(c string) (*domain.ZakatFitr, error) {
	if z, ok := f.zakat[c]; ok {
		return &z, nil
	}
	return nil, nil
}
func (f *fakeSeasonRepo) AllZakatFitr() ([]domain.ZakatFitr, error) { return nil, nil }
func (f *fakeSeasonRepo) UpsertZakatFitr(z *domain.ZakatFitr) error {
	if f.zakat == nil {
		f.zakat = map[string]domain.ZakatFitr{}
	}
	f.zakat[z.CountryCode] = *z
	return nil
}
func (f *fakeSeasonRepo) DeleteZakatFitr(string) error { return nil }
func (f *fakeSeasonRepo) ActiveAnnouncements(country, lang string, after int, _ time.Time, limit int) ([]domain.Announcement, error) {
	f.gotFilter = [3]any{country, lang, after}
	return f.ann, nil
}
func (f *fakeSeasonRepo) ListAnnouncements(int) ([]domain.Announcement, error) { return f.ann, nil }
func (f *fakeSeasonRepo) CreateAnnouncement(a *domain.Announcement, _ string) error {
	a.ID = len(f.ann) + 1
	f.ann = append(f.ann, *a)
	return nil
}
func (f *fakeSeasonRepo) DeleteAnnouncement(int) error { return nil }

func statusOf(err error) int {
	if ae, ok := apperror.As(err); ok {
		return ae.Status
	}
	return 0
}

func TestSetMonthStartValidates(t *testing.T) {
	repo := &fakeSeasonRepo{}
	svc := NewSeasonService(repo)

	ok := &domain.HijriMonthStart{CountryCode: "fr", HijriYear: 1448, HijriMonth: 9, StartsOn: "2027-02-09"}
	if err := svc.SetMonthStart(ok); err != nil {
		t.Fatal(err)
	}
	if repo.starts[0].CountryCode != "FR" {
		t.Fatalf("country should be upper-cased, got %q", repo.starts[0].CountryCode)
	}
	everywhere := &domain.HijriMonthStart{CountryCode: "*", HijriYear: 1448, HijriMonth: 9, StartsOn: "2027-02-08"}
	if err := svc.SetMonthStart(everywhere); err != nil {
		t.Fatal(err)
	}

	for name, bad := range map[string]*domain.HijriMonthStart{
		"country":    {CountryCode: "France", HijriYear: 1448, HijriMonth: 9, StartsOn: "2027-02-09"},
		"date":       {CountryCode: "FR", HijriYear: 1448, HijriMonth: 9, StartsOn: "9/2/2027"},
		"wrong year": {CountryCode: "FR", HijriYear: 1447, HijriMonth: 9, StartsOn: "2027-02-09"},
		"month":      {CountryCode: "FR", HijriYear: 1448, HijriMonth: 13, StartsOn: "2027-02-09"},
	} {
		if err := svc.SetMonthStart(bad); statusOf(err) != 400 {
			t.Errorf("%s: want a validation error, got %v", name, err)
		}
	}
}

func TestCalendarMergesCountryAndEverywhere(t *testing.T) {
	repo := &fakeSeasonRepo{
		starts: []domain.HijriMonthStart{
			{CountryCode: "*", HijriYear: 1448, HijriMonth: 9, StartsOn: "2027-02-08"},
			{CountryCode: "MA", HijriYear: 1448, HijriMonth: 9, StartsOn: "2027-02-09"},
		},
		zakat: map[string]domain.ZakatFitr{"FR": {CountryCode: "FR", Amount: 9, Currency: "EUR", Source: "x"}},
	}
	svc := NewSeasonService(repo)
	cal, err := svc.Calendar("fr")
	if err != nil {
		t.Fatal(err)
	}
	if len(cal.MonthStarts) != 1 || cal.MonthStarts[0].CountryCode != "*" || cal.ZakatFitr == nil {
		t.Fatalf("FR gets the * entry and its zakat: %+v", cal)
	}
	cal, _ = svc.Calendar("bogus")
	if cal.CountryCode != "" || cal.ZakatFitr != nil || len(cal.MonthStarts) != 1 {
		t.Fatalf("an unknown country gets the * entries only: %+v", cal)
	}
}

func TestZakatFitrNeedsASource(t *testing.T) {
	svc := NewSeasonService(&fakeSeasonRepo{})
	if err := svc.SetZakatFitr(&domain.ZakatFitr{CountryCode: "FR", Amount: 9, Currency: "eur"}); statusOf(err) != 400 {
		t.Fatalf("an amount without its source must be refused, got %v", err)
	}
	if err := svc.SetZakatFitr(&domain.ZakatFitr{CountryCode: "FR", Amount: 9, Currency: "eur", Source: "CFCM"}); err != nil {
		t.Fatal(err)
	}
	if err := svc.SetZakatFitr(&domain.ZakatFitr{CountryCode: "FR", Amount: 0, Currency: "EUR", Source: "CFCM"}); statusOf(err) != 400 {
		t.Fatalf("a zero amount must be refused, got %v", err)
	}
}

func TestAnnouncements(t *testing.T) {
	repo := &fakeSeasonRepo{}
	svc := NewSeasonService(repo)
	if err := svc.CreateAnnouncement(&domain.Announcement{Title: "  ", Body: "x"}, ""); statusOf(err) != 400 {
		t.Fatalf("an empty title must be refused, got %v", err)
	}
	if err := svc.CreateAnnouncement(&domain.Announcement{Title: "Ramadan", Lang: "de"}, ""); statusOf(err) != 400 {
		t.Fatalf("an unknown lang must be refused, got %v", err)
	}
	a := &domain.Announcement{Title: "Ramadan Moubarak", Lang: "FR", CountryCode: "fr"}
	if err := svc.CreateAnnouncement(a, ""); err != nil {
		t.Fatal(err)
	}
	if a.Lang != "fr" || a.CountryCode != "FR" || a.StartsAt.IsZero() {
		t.Fatalf("normalised and started now: %+v", a)
	}
	past := a.StartsAt.Add(-time.Hour)
	if err := svc.CreateAnnouncement(&domain.Announcement{Title: "x", EndsAt: &past}, ""); statusOf(err) != 400 {
		t.Fatalf("ending before it starts must be refused, got %v", err)
	}

	// Unknown values from the app are ignored rather than refused.
	if _, err := svc.Announcements("xx1", "de", -4); err != nil {
		t.Fatal(err)
	}
	if repo.gotFilter != [3]any{"", "", 0} {
		t.Fatalf("filters should fall back to everyone: %v", repo.gotFilter)
	}
}
