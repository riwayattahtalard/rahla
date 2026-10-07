package domain

import (
	"testing"
	"time"
)

func d(s string) Day {
	t, err := time.Parse("2006-01-02", s)
	if err != nil {
		panic(err)
	}
	return t
}

func TestLocalDayAndWeek(t *testing.T) {
	late := time.Date(2026, 9, 27, 23, 30, 0, 0, time.UTC) // Sunday 23:30 UTC
	if got := LocalDay(late, "Asia/Tokyo"); !got.Equal(d("2026-09-28")) {
		t.Fatalf("Tokyo day = %v", got)
	}
	if got := LocalDay(late, "not/a-zone"); !got.Equal(d("2026-09-27")) {
		t.Fatalf("unknown zone must fall back to UTC, got %v", got)
	}
	if got := WeekStart(d("2026-09-27")); !got.Equal(d("2026-09-21")) { // Sunday → its Monday
		t.Fatalf("week start = %v", got)
	}
	if got := WeekStart(d("2026-09-28")); !got.Equal(d("2026-09-28")) {
		t.Fatalf("Monday is its own week start, got %v", got)
	}
}

func TestXPForEvent(t *testing.T) {
	cases := []struct {
		event, entity string
		meta          map[string]interface{}
		source        string
		xp            int
	}{
		{EventLearnSession, "", map[string]interface{}{"mode": "listen"}, XPSourceLearn, 10},
		{EventLearnSession, "", map[string]interface{}{"mode": "memory", "passed": true}, XPSourceLearn, 20},
		{EventLearnSession, "", map[string]interface{}{"mode": "challenge", "passed": true}, XPSourceLearn, 30},
		{EventLearnSession, "", map[string]interface{}{"mode": "review", "ayahs": float64(4)}, XPSourceLearn, 12},
		{EventLearnSession, "", map[string]interface{}{"mode": "review", "ayahs": 50}, XPSourceLearn, 30},
		{"complete_azkar", "azkar", nil, XPSourceAzkar, 10},
		{"view_content", "surah", map[string]interface{}{}, XPSourceReading, 5},
		{"view_content", "surah", map[string]interface{}{"source": "learn"}, "", 0},
		{"play_audio", "surah", nil, "", 0},
	}
	for _, c := range cases {
		src, xp := XPForEvent(c.event, c.entity, c.meta)
		if src != c.source || xp != c.xp {
			t.Errorf("%s %v: got %s/%d, want %s/%d", c.event, c.meta, src, xp, c.source, c.xp)
		}
	}
}

func TestReachGoalBuildsAStreakAndEarnsFreezes(t *testing.T) {
	var s StreakState
	day := d("2026-09-01")
	for i := 0; i < 7; i++ {
		s, _ = ReachGoal(s, day.AddDate(0, 0, i))
	}
	if s.Current != 7 || s.Longest != 7 || s.Freezes != 1 {
		t.Fatalf("after 7 days: %+v", s)
	}
	again, _ := ReachGoal(s, day.AddDate(0, 0, 6))
	if again.Current != 7 {
		t.Fatal("reaching the goal twice the same day must not count twice")
	}
}

func TestFreezesCoverMissedDays(t *testing.T) {
	last := d("2026-09-10")
	s := StreakState{Current: 12, Longest: 12, LastGoalDay: &last, Freezes: 2}

	if got := EffectiveStreak(s, d("2026-09-12")); got != 12 {
		t.Fatalf("one missed day with freezes keeps the streak, got %d", got)
	}
	next, frozen := ReachGoal(s, d("2026-09-13")) // missed 11 and 12
	if next.Current != 13 || next.Freezes != 0 || len(frozen) != 2 || !frozen[0].Equal(d("2026-09-11")) {
		t.Fatalf("freezes: %+v frozen=%v", next, frozen)
	}

	s.Freezes = 1
	if got := EffectiveStreak(s, d("2026-09-13")); got != 0 {
		t.Fatalf("two missed days with one freeze breaks the streak, got %d", got)
	}
	broken, frozen := ReachGoal(s, d("2026-09-13"))
	if broken.Current != 1 || broken.Longest != 12 || len(frozen) != 0 || broken.Freezes != 1 {
		t.Fatalf("broken streak: %+v", broken)
	}
}

func TestFreezesAreCapped(t *testing.T) {
	var s StreakState
	day := d("2026-01-01")
	for i := 0; i < 35; i++ {
		s, _ = ReachGoal(s, day.AddDate(0, 0, i))
	}
	if s.Freezes != MaxStreakFreezes {
		t.Fatalf("freezes = %d, want capped at %d", s.Freezes, MaxStreakFreezes)
	}
}

func TestNextTier(t *testing.T) {
	cases := []struct{ tier, days, next, change int }{
		{0, 5, 1, 1}, {0, 7, 1, 1}, {0, 0, 0, 0}, {3, 3, 3, 0},
		{3, 1, 2, -1}, {5, 7, 5, 0}, {2, 4, 2, 0},
	}
	for _, c := range cases {
		next, change := NextTier(c.tier, c.days)
		if next != c.next || change != c.change {
			t.Errorf("NextTier(%d,%d) = %d,%d want %d,%d", c.tier, c.days, next, change, c.next, c.change)
		}
	}
}

func TestDailyQuests(t *testing.T) {
	a := DailyQuests("user-1", d("2026-09-27"), 20)
	b := DailyQuests("user-1", d("2026-09-27"), 20)
	if len(a) != 3 || a[0].Key != "xp" || a[0].Target != 30 {
		t.Fatalf("quests: %+v", a)
	}
	for i := range a {
		if a[i] != b[i] {
			t.Fatal("quests must be stable for a user and a day")
		}
	}
	if a[1].Counter == a[2].Counter {
		t.Fatalf("the two drawn quests must measure different things: %+v", a)
	}
	varied := false
	for i := 0; i < 10; i++ {
		q := DailyQuests("user-1", d("2026-09-01").AddDate(0, 0, i), 20)
		if q[1].Key != a[1].Key {
			varied = true
		}
	}
	if !varied {
		t.Fatal("quests should change from one day to another")
	}
}

func TestEventAmount(t *testing.T) {
	for _, tc := range []struct {
		meta map[string]interface{}
		want int
	}{
		{nil, 1},
		{map[string]interface{}{"count": float64(12)}, 12},
		{map[string]interface{}{"count": float64(0)}, 1},
		{map[string]interface{}{"count": float64(2.5)}, 1},
		{map[string]interface{}{"count": float64(MaxEventCount + 1)}, 1},
		{map[string]interface{}{"count": "7"}, 1},
	} {
		if got := EventAmount(tc.meta); got != tc.want {
			t.Errorf("EventAmount(%v) = %d, want %d", tc.meta, got, tc.want)
		}
	}
}

func TestJustReached(t *testing.T) {
	for _, tc := range []struct {
		current, target, amount int
		want                    bool
	}{
		{10, 10, 1, true},  // exactly reached
		{14, 10, 7, true},  // 7 verses took it from 7 to 14
		{14, 10, 3, false}, // already past before this event
		{9, 10, 1, false},
		{5, 0, 1, false},
	} {
		if got := JustReached(tc.current, tc.target, tc.amount); got != tc.want {
			t.Errorf("JustReached(%d, %d, %d) = %v, want %v", tc.current, tc.target, tc.amount, got, tc.want)
		}
	}
}

func TestRetentionRates(t *testing.T) {
	d1, d7, d30 := RetentionRates([]RetentionCohort{
		{Signups: 10, D1Eligible: 10, D1: 4, D7Eligible: 10, D7: 2, D30Eligible: 0},
		{Signups: 6, D1Eligible: 5, D1: 1, D7Eligible: 0},
	})
	if d1 == nil || *d1 != 5.0/15 {
		t.Fatalf("d1 = %v, want 5/15 (the cohort counts only users whose day 1 is over)", d1)
	}
	if d7 == nil || *d7 != 0.2 {
		t.Fatalf("d7 = %v, want 0.2", d7)
	}
	if d30 != nil {
		t.Fatalf("d30 = %v, want nil: nobody signed up 30 days ago", *d30)
	}
}
