package postgres

import (
	"testing"
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/domain"
)

func day(offset int) string { return time.Now().AddDate(0, 0, offset).Format("2006-01-02") }

func TestCalculateStreaks(t *testing.T) {
	cases := []struct {
		name             string
		dates            []string
		current, longest int
	}{
		{"empty", nil, 0, 0},
		{"today only", []string{day(0)}, 1, 1},
		{"ongoing run", []string{day(0), day(-1), day(-2)}, 3, 3},
		{"run from yesterday", []string{day(-1), day(-2)}, 2, 2},
		{"broken streak keeps longest", []string{day(-5), day(-6), day(-7), day(-8)}, 0, 4},
		{"gap then older longer run", []string{day(0), day(-3), day(-4), day(-5)}, 1, 3},
	}
	for _, c := range cases {
		cur, long := calculateStreaks(c.dates)
		if cur != c.current || long != c.longest {
			t.Errorf("%s: got (%d,%d), want (%d,%d)", c.name, cur, long, c.current, c.longest)
		}
	}
}

func TestCalculateResilience(t *testing.T) {
	if got := calculateResilience([]string{day(0), day(-1), day(-2)}); got != 100 {
		t.Errorf("no break should score 100, got %v", got)
	}
	// one break of 2 missed days → 100 - 2*7
	if got := calculateResilience([]string{day(0), day(-3)}); got != 86 {
		t.Errorf("got %v, want 86", got)
	}
	if got := calculateResilience([]string{day(0), day(-40)}); got != 0 {
		t.Errorf("long break should floor at 0, got %v", got)
	}
}

func TestPredictMilestonesSkipsOwnedAndReached(t *testing.T) {
	j := &domain.SpiritualJourney{CurrentStreak: 3, Badges: []domain.AwardedBadge{{ID: "audio_1"}}}
	preds := predictMilestones(j, 100, 1)
	names := map[string]bool{}
	for _, p := range preds {
		names[p.Name] = true
	}
	if names["First Listening"] || names["Dhikr Master"] {
		t.Fatalf("owned or reached badges must not be predicted: %+v", preds)
	}
	if !names["Faithful Starter"] || !names["Audio Devotee"] {
		t.Fatalf("missing predictions: %+v", preds)
	}
}
