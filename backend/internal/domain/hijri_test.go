package domain

import (
	"testing"
	"time"
)

func day(s string) time.Time {
	t, _ := time.Parse("2006-01-02", s)
	return t
}

func TestTabularHijriKnownDates(t *testing.T) {
	// 1 Ramadan 1447 was 18 or 19 Feb 2026 depending on the country; the
	// tabular calendar must land within a day of it.
	y, m, _ := TabularHijri(day("2026-02-20"))
	if y != 1447 || m != 9 {
		t.Fatalf("2026-02-20 = %d/%d, want Ramadan 1447", y, m)
	}
	y, m, _ = TabularHijri(day("2027-02-20"))
	if y != 1448 || m != 9 {
		t.Fatalf("2027-02-20 = %d/%d, want Ramadan 1448", y, m)
	}
}

func TestMonthStartPlausible(t *testing.T) {
	// Ramadan 1448 is expected on 8 or 9 February 2027.
	for _, d := range []string{"2027-02-08", "2027-02-09"} {
		if !MonthStartPlausible(1448, 9, day(d)) {
			t.Errorf("%s should be a plausible 1 Ramadan 1448", d)
		}
	}
	if MonthStartPlausible(1448, 9, day("2027-03-08")) {
		t.Error("a month off must be refused")
	}
	if MonthStartPlausible(1447, 9, day("2027-02-08")) {
		t.Error("the wrong year must be refused")
	}
}
