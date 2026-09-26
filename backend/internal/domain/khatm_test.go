package domain

import "testing"

func TestPortionPagesCoverMushafExactlyOnce(t *testing.T) {
	for _, days := range []int{1, 7, 29, 30, 40, 60, 365} {
		next := 1
		for d := 0; d < days; d++ {
			from, to := PortionPages(d, days)
			if from != next {
				t.Fatalf("days=%d day=%d starts at %d, want %d", days, d, from, next)
			}
			if days <= TotalMushafPages && to < from {
				t.Fatalf("days=%d day=%d empty portion %d-%d", days, d, from, to)
			}
			if to >= from {
				next = to + 1
			}
		}
		if next != TotalMushafPages+1 {
			t.Fatalf("days=%d ends before page 604 (next=%d)", days, next)
		}
	}
	if from, to := PortionPages(0, 30); from != 1 || to != 20 {
		t.Fatalf("30-day plan first portion = %d-%d, want 1-20", from, to)
	}
}
