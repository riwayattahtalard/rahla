package domain

import (
	"testing"
	"time"
)

var t0 = time.Date(2026, 9, 25, 12, 0, 0, 0, time.UTC)

func TestScheduleReviewProgression(t *testing.T) {
	r := NewAyahReview(1, 1, t0)

	r = ScheduleReview(r, 1.0, t0)
	if r.IntervalDays != 1 || !r.DueAt.Equal(t0.Add(24*time.Hour)) {
		t.Fatalf("1st pass: interval=%d due=%v, want 1 day", r.IntervalDays, r.DueAt)
	}
	r = ScheduleReview(r, 1.0, t0)
	if r.IntervalDays != 3 {
		t.Fatalf("2nd pass: interval=%d, want 3", r.IntervalDays)
	}
	prevEase := r.Ease
	r = ScheduleReview(r, 1.0, t0)
	if want := int(3*prevEase + 0.5); r.IntervalDays != want {
		t.Fatalf("3rd pass: interval=%d, want %d (3 × ease %.2f)", r.IntervalDays, want, prevEase)
	}
	if r.Repetitions != 3 || r.Lapses != 0 {
		t.Fatalf("reps=%d lapses=%d, want 3/0", r.Repetitions, r.Lapses)
	}
}

func TestScheduleReviewFailureRelearnsSoon(t *testing.T) {
	r := NewAyahReview(1, 1, t0)
	r = ScheduleReview(r, 1.0, t0)
	r = ScheduleReview(r, 1.0, t0)
	easeBefore := r.Ease

	r = ScheduleReview(r, 0.4, t0)
	if r.Repetitions != 0 || r.Lapses != 1 || r.IntervalDays != 0 {
		t.Fatalf("after fail: reps=%d lapses=%d interval=%d, want 0/1/0", r.Repetitions, r.Lapses, r.IntervalDays)
	}
	if !r.DueAt.Equal(t0.Add(10 * time.Minute)) {
		t.Fatalf("after fail: due=%v, want +10min", r.DueAt)
	}
	if r.Ease >= easeBefore {
		t.Fatalf("ease should drop on failure: %.2f -> %.2f", easeBefore, r.Ease)
	}
	if r.LastScore == nil || *r.LastScore != 0.4 {
		t.Fatalf("last score not recorded")
	}
}

func TestScheduleReviewEaseFloor(t *testing.T) {
	r := NewAyahReview(1, 1, t0)
	for i := 0; i < 20; i++ {
		r = ScheduleReview(r, 0, t0)
	}
	if r.Ease < 1.3 {
		t.Fatalf("ease fell below floor: %.2f", r.Ease)
	}
}

func TestScoreToQualityBoundaries(t *testing.T) {
	cases := map[float64]int{1: 5, 0.95: 5, 0.9: 4, 0.85: 4, 0.7: 3, 0.69: 2, 0.5: 2, 0.1: 1, 0: 0}
	for score, want := range cases {
		if got := scoreToQuality(score); got != want {
			t.Errorf("scoreToQuality(%v) = %d, want %d", score, got, want)
		}
	}
}
