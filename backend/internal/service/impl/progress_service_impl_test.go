package impl

import (
	"testing"
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/domain"
)

// fakeProgressRepo keeps one user's progress in memory.
type fakeProgressRepo struct {
	p        domain.UserProgress
	xp       map[string]map[string]int // day → source → xp
	counters map[string]map[string]int
	frozen   map[string]bool
	claimed  map[string]bool
}

func newFakeProgress() *fakeProgressRepo {
	return &fakeProgressRepo{
		p:        domain.UserProgress{DailyGoal: 20, Timezone: "UTC"},
		xp:       map[string]map[string]int{},
		counters: map[string]map[string]int{},
		frozen:   map[string]bool{},
		claimed:  map[string]bool{},
	}
}

func (f *fakeProgressRepo) Get(string) (*domain.UserProgress, error) { c := f.p; return &c, nil }
func (f *fakeProgressRepo) Award(_ string, apply func(*domain.UserProgress, domain.DayXPReader) (domain.AwardPlan, error)) (*domain.UserProgress, error) {
	p := f.p
	plan, err := apply(&p, func(day domain.Day, source string) (int, error) {
		total := 0
		for s, v := range f.xp[day.Format(dayKey)] {
			if source == "" || s == source {
				total += v
			}
		}
		return total, nil
	})
	if err != nil {
		return nil, err
	}
	key := plan.Day.Format(dayKey)
	if f.xp[key] == nil {
		f.xp[key] = map[string]int{}
		f.counters[key] = map[string]int{}
	}
	f.xp[key][plan.Source] += plan.XP
	for c, v := range plan.Counters {
		f.counters[key][c] += v
	}
	for _, d := range plan.Frozen {
		f.frozen[d.Format(dayKey)] = true
	}
	f.p = p
	return &p, nil
}
func (f *fakeProgressRepo) SaveSettings(_ string, goal *int, tz *string) error {
	if goal != nil {
		f.p.DailyGoal, f.p.GoalSet = *goal, true
	}
	if tz != nil {
		f.p.Timezone = *tz
	}
	return nil
}
func (f *fakeProgressRepo) SaveLeague(_ string, tier int, week domain.Day, change int) error {
	f.p.LeagueTier, f.p.LeagueWeek, f.p.LeagueChange = tier, &week, change
	return nil
}
func (f *fakeProgressRepo) DayXP(_ string, from, to domain.Day) (map[string]int, error) {
	out := map[string]int{}
	for d := from; !d.After(to); d = d.AddDate(0, 0, 1) {
		for _, v := range f.xp[d.Format(dayKey)] {
			out[d.Format(dayKey)] += v
		}
	}
	return out, nil
}
func (f *fakeProgressRepo) Counters(_ string, day domain.Day) (map[string]int, error) {
	return f.counters[day.Format(dayKey)], nil
}
func (f *fakeProgressRepo) FrozenDays(string, domain.Day, domain.Day) (map[string]bool, error) {
	return f.frozen, nil
}
func (f *fakeProgressRepo) ClaimedQuests(string, domain.Day) (map[string]bool, error) {
	return f.claimed, nil
}
func (f *fakeProgressRepo) ClaimQuest(_ string, _ domain.Day, key string) (bool, error) {
	if f.claimed[key] {
		return false, nil
	}
	f.claimed[key] = true
	return true, nil
}
func (f *fakeProgressRepo) CircleLeagues(string, domain.Day) ([]domain.CircleLeague, error) {
	return nil, nil
}

func progressAt(repo domain.ProgressRepository, now time.Time) *progressService {
	return &progressService{repo: repo, now: func() time.Time { return now }}
}

var memoryPassed = map[string]interface{}{"mode": "memory", "passed": true, "ayahs": 4}

func TestReachingTheGoalStartsTheStreak(t *testing.T) {
	repo := newFakeProgress()
	svc := progressAt(repo, time.Date(2026, 9, 28, 10, 0, 0, 0, time.UTC))

	if err := svc.AwardForEvent("u", "learn_session", "lesson", map[string]interface{}{"mode": "listen"}); err != nil {
		t.Fatal(err)
	}
	if repo.p.CurrentStreak != 0 || repo.p.TotalXP != 10 {
		t.Fatalf("10/20 XP: no streak yet, got %+v", repo.p)
	}
	_ = svc.AwardForEvent("u", "learn_session", "lesson", memoryPassed) // +20 → 30
	if repo.p.CurrentStreak != 1 || repo.p.TotalXP != 30 {
		t.Fatalf("goal reached: streak 1, got %+v", repo.p)
	}
	_ = svc.AwardForEvent("u", "learn_session", "lesson", memoryPassed)
	if repo.p.CurrentStreak != 1 {
		t.Fatal("more XP the same day must not add streak days")
	}

	sum, err := svc.Summary("u")
	if err != nil || sum.TodayXP != 50 || sum.Streak.Current != 1 || len(sum.Streak.Week) != 7 || !sum.Streak.Week[0].Met {
		t.Fatalf("summary: %+v %v", sum, err)
	}
	if sum.Quests[0].Key != "xp" || sum.Quests[0].Progress != 30 {
		t.Fatalf("xp quest progress capped at its target (30): %+v", sum.Quests[0])
	}
}

func TestDailyCapsLimitFarming(t *testing.T) {
	repo := newFakeProgress()
	svc := progressAt(repo, time.Date(2026, 9, 28, 10, 0, 0, 0, time.UTC))
	for i := 0; i < 10; i++ {
		_ = svc.AwardForEvent("u", "view_content", "surah", map[string]interface{}{})
	}
	if repo.p.TotalXP != 15 {
		t.Fatalf("reading XP must stop at the 15/day cap, got %d", repo.p.TotalXP)
	}
}

func TestQuestClaimOnlyOnceAndOnlyWhenDone(t *testing.T) {
	repo := newFakeProgress()
	svc := progressAt(repo, time.Date(2026, 9, 28, 10, 0, 0, 0, time.UTC))
	if _, err := svc.ClaimQuest("u", "xp"); status(err) != 400 {
		t.Fatalf("unfinished quest must be refused, got %v", err)
	}
	if _, err := svc.ClaimQuest("u", "nope"); status(err) != 404 {
		t.Fatalf("unknown quest must be 404, got %v", err)
	}
	for i := 0; i < 2; i++ {
		_ = svc.AwardForEvent("u", "learn_session", "lesson", memoryPassed) // 40 XP ≥ 30
	}
	before := repo.p.TotalXP
	if _, err := svc.ClaimQuest("u", "xp"); err != nil {
		t.Fatal(err)
	}
	if _, err := svc.ClaimQuest("u", "xp"); err != nil {
		t.Fatal(err)
	}
	if repo.p.TotalXP != before+domain.QuestRewardXP {
		t.Fatalf("reward must be paid once: %d → %d", before, repo.p.TotalXP)
	}
}

func TestLeagueRollsOverFinishedWeeks(t *testing.T) {
	repo := newFakeProgress()
	monday := time.Date(2026, 9, 21, 9, 0, 0, 0, time.UTC)
	// Week 1: goal met 5 days.
	for i := 0; i < 5; i++ {
		svc := progressAt(repo, monday.AddDate(0, 0, i))
		if i == 0 {
			if _, err := svc.Summary("u"); err != nil { // first visit starts the league week
				t.Fatal(err)
			}
		}
		_ = svc.AwardForEvent("u", "learn_session", "lesson", memoryPassed)
	}
	sum, _ := progressAt(repo, monday.AddDate(0, 0, 7)).Summary("u")
	if sum.League.Tier != 1 || sum.League.LastChange != 1 || sum.League.Name != "sprout" {
		t.Fatalf("5 good days must promote: %+v", sum.League)
	}
	// Two idle weeks: demoted back to seed, never below.
	sum, _ = progressAt(repo, monday.AddDate(0, 0, 28)).Summary("u")
	if sum.League.Tier != 0 || sum.League.LastChange != 0 {
		t.Fatalf("idle weeks must demote to seed and stop there: %+v", sum.League)
	}
}

func TestSettingsValidation(t *testing.T) {
	svc := progressAt(newFakeProgress(), time.Now())
	bad, tz := 15, "Mars/Olympus"
	if _, err := svc.UpdateSettings("u", &bad, nil); status(err) != 400 {
		t.Fatalf("goal 15 is not a preset, got %v", err)
	}
	if _, err := svc.UpdateSettings("u", nil, &tz); status(err) != 400 {
		t.Fatalf("unknown timezone must be 400, got %v", err)
	}
	good, paris := 40, "Europe/Paris"
	sum, err := svc.UpdateSettings("u", &good, &paris)
	if err != nil || sum.DailyGoal != 40 || !sum.GoalSet {
		t.Fatalf("settings: %+v %v", sum, err)
	}
}

// The outbox sends what was done offline later: it counts on its own day,
// and the days keep the streak going.
func TestOfflineActionsCountOnTheirDay(t *testing.T) {
	repo := newFakeProgress()
	wednesday := time.Date(2026, 9, 30, 9, 0, 0, 0, time.UTC)
	svc := progressAt(repo, wednesday)
	at := func(day int) map[string]interface{} {
		return map[string]interface{}{"mode": "memory", "passed": true, "ayahs": 4,
			domain.MetaOccurredAt: time.Date(2026, 9, day, 20, 0, 0, 0, time.UTC).Format(time.RFC3339)}
	}
	for _, day := range []int{28, 29} { // Monday and Tuesday, sent on Wednesday
		_ = svc.AwardForEvent("u", "learn_session", "lesson", at(day))
	}
	if repo.xp["2026-09-28"] == nil || repo.xp["2026-09-29"] == nil || repo.xp["2026-09-30"] != nil {
		t.Fatalf("XP on Monday and Tuesday, none on Wednesday: %v", repo.xp)
	}
	if repo.p.CurrentStreak != 2 {
		t.Fatalf("two days in a row: streak 2, got %d", repo.p.CurrentStreak)
	}
	_ = svc.AwardForEvent("u", "learn_session", "lesson", at(28)) // arrives again, out of order
	if repo.p.CurrentStreak != 2 {
		t.Fatalf("an older day never breaks the streak: %d", repo.p.CurrentStreak)
	}
}
