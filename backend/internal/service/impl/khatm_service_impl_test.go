package impl

import (
	"testing"
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/domain"
)

type fakeKhatmRepo struct {
	plan      *domain.KhatmPlan
	done      map[int]bool
	completed bool
}

func (f *fakeKhatmRepo) Active(string) (*domain.KhatmPlan, error) { return f.plan, nil }
func (f *fakeKhatmRepo) Create(_ string, days int, start time.Time) (*domain.KhatmPlan, error) {
	f.plan = &domain.KhatmPlan{ID: 1, Days: days, StartDate: start, IsActive: true}
	f.done = map[int]bool{}
	return f.plan, nil
}
func (f *fakeKhatmRepo) Deactivate(string) error            { f.plan = nil; return nil }
func (f *fakeKhatmRepo) DoneDays(int) (map[int]bool, error) { return f.done, nil }
func (f *fakeKhatmRepo) SetDone(_ int, d int, done bool) error {
	if done {
		f.done[d] = true
	} else {
		delete(f.done, d)
	}
	return nil
}
func (f *fakeKhatmRepo) Complete(int) error { f.completed = true; return nil }
func (f *fakeKhatmRepo) PageBounds(int, int) (*domain.AyahRef, *domain.AyahRef, error) {
	return &domain.AyahRef{SurahNumber: 1, AyahNumber: 1}, &domain.AyahRef{SurahNumber: 2, AyahNumber: 5}, nil
}

func TestKhatmBehindAndCompletion(t *testing.T) {
	repo := &fakeKhatmRepo{}
	spy := &spyDeps{}
	svc := NewKhatmService(repo, spy, spy).(*khatmService)
	start := time.Date(2026, 9, 1, 9, 0, 0, 0, time.UTC)
	svc.now = func() time.Time { return start }

	st, err := svc.Start("u", 3, nil)
	if err != nil {
		t.Fatal(err)
	}
	if len(st.Portions) != 3 || st.Portions[2].ToPage != 604 || st.Portions[0].Start == nil {
		t.Fatalf("bad portions: %+v", st.Portions)
	}

	// Two days later, nothing read: today's portion and the two before are due.
	svc.now = func() time.Time { return start.AddDate(0, 0, 2) }
	st, _ = svc.Status("u")
	if st.TodayIdx != 2 || st.Behind != 3 {
		t.Fatalf("today=%d behind=%d, want 2 and 3", st.TodayIdx, st.Behind)
	}

	for d := 0; d < 3; d++ {
		if st, err = svc.MarkDay("u", d, true); err != nil {
			t.Fatal(err)
		}
	}
	if !repo.completed || st.Plan.CompletedAt == nil || st.Behind != 0 {
		t.Fatalf("plan should be complete: %+v", st.Plan)
	}
	if spy.streaks != 3 || len(spy.garden) != 3 {
		t.Fatalf("each read day should feed streak and garden: %d %d", spy.streaks, len(spy.garden))
	}
}

func TestKhatmValidation(t *testing.T) {
	svc := NewKhatmService(&fakeKhatmRepo{}, nil, nil)
	if _, err := svc.Start("u", 0, nil); status(err) != 400 {
		t.Fatalf("0 days should be rejected, got %v", err)
	}
	if _, err := svc.MarkDay("u", 0, true); status(err) != 404 {
		t.Fatalf("no plan should be 404, got %v", err)
	}
	_, _ = svc.Start("u", 30, nil)
	if _, err := svc.MarkDay("u", 30, true); status(err) != 400 {
		t.Fatalf("day 30 of a 30-day plan should be rejected, got %v", err)
	}
}

func TestKhatmStartsOnALaterDay(t *testing.T) {
	svc := NewKhatmService(&fakeKhatmRepo{}, nil, nil).(*khatmService)
	today := time.Date(2027, 1, 20, 9, 0, 0, 0, time.UTC)
	svc.now = func() time.Time { return today }

	ramadan := time.Date(2027, 2, 8, 0, 0, 0, 0, time.UTC)
	st, err := svc.Start("u", 30, &ramadan)
	if err != nil {
		t.Fatal(err)
	}
	if !st.Plan.StartDate.Equal(ramadan) || st.TodayIdx >= 0 || st.Behind != 0 {
		t.Fatalf("a plan starting later is not due yet: start=%v today=%d behind=%d", st.Plan.StartDate, st.TodayIdx, st.Behind)
	}

	for _, bad := range []time.Time{today.AddDate(0, 0, -1), today.AddDate(0, 0, 91)} {
		if _, err := svc.Start("u", 30, &bad); status(err) != 400 {
			t.Fatalf("start %v should be refused, got %v", bad, err)
		}
	}
}
