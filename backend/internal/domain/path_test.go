package domain

import (
	"math/rand"
	"testing"
	"time"
)

var pathNow = time.Date(2026, 9, 27, 12, 0, 0, 0, time.UTC)

func lesson(id, course, surah, from, to int, mastered bool, modes ...string) LearnLesson {
	l := LearnLesson{ID: id, CourseID: course, SurahNumber: surah, AyahStart: from, AyahEnd: to, ModesDone: modes}
	if mastered {
		t := pathNow.Add(-48 * time.Hour)
		l.CompletedAt = &t
	}
	return l
}

func TestAyahStrengthFades(t *testing.T) {
	r := AyahReview{IntervalDays: 4, DueAt: pathNow.Add(time.Hour)}
	if AyahStrength(r, pathNow) != 1 {
		t.Fatal("an ayah not yet due is fully remembered")
	}
	r.DueAt = pathNow.Add(-4 * 24 * time.Hour) // one interval late
	if s := AyahStrength(r, pathNow); s < 0.36 || s > 0.38 {
		t.Fatalf("one interval late should be ~e^-1, got %v", s)
	}
}

func TestBuildPathUnlocksInOrderAndGatesSections(t *testing.T) {
	courses := []LearnCourse{{ID: 1}, {ID: 2}, {ID: 3}}
	lessons := map[int][]LearnLesson{
		1: {lesson(10, 1, 1, 1, 7, true, "listen", "read", "memory"), lesson(11, 1, 112, 1, 4, false, "listen")},
		2: {lesson(20, 2, 113, 1, 5, false)},
		3: {}, // empty course: skipped
	}
	rng := rand.New(rand.NewSource(1))
	p := BuildPath(courses, lessons, nil, nil, pathNow, rng)

	if len(p.Sections) != 2 {
		t.Fatalf("empty sections must be skipped, got %d", len(p.Sections))
	}
	s1, s2 := p.Sections[0], p.Sections[1]
	if s1.Units[0].State != UnitMastered || s1.Units[1].State != UnitActive {
		t.Fatalf("section 1 states: %s %s", s1.Units[0].State, s1.Units[1].State)
	}
	if steps := s1.Units[1].Steps; !steps[0].Done || steps[1].Done || steps[2].Done {
		t.Fatalf("steps of the active unit: %+v", steps)
	}
	if s1.Challenge.State != ChallengeLocked {
		t.Fatalf("the gate stays locked until every unit is mastered: %+v", s1.Challenge)
	}
	if !s1.Challenge.CanTestOut || len(s1.Challenge.Ayahs) == 0 {
		t.Fatalf("an open, unfinished section can be tested out: %+v", s1.Challenge)
	}
	if s2.Unlocked || s2.Units[0].State != UnitLocked || s2.Challenge.CanTestOut || s2.Challenge.Ayahs != nil {
		t.Fatal("next section (and its test-out) opens only after the challenge")
	}

	// Master everything in section 1: the challenge opens, draws ayahs in mushaf order.
	lessons[1][1] = lesson(11, 1, 112, 1, 4, true)
	p = BuildPath(courses, lessons, nil, nil, pathNow, rng)
	ch := p.Sections[0].Challenge
	if ch.State != ChallengeAvailable || len(ch.Ayahs) != 8 || ch.CanTestOut {
		t.Fatalf("challenge: %+v", ch)
	}
	for i := 1; i < len(ch.Ayahs); i++ {
		a, b := ch.Ayahs[i-1], ch.Ayahs[i]
		if a.SurahNumber > b.SurahNumber || (a.SurahNumber == b.SurahNumber && a.AyahNumber >= b.AyahNumber) {
			t.Fatalf("challenge ayahs must be in mushaf order: %+v", ch.Ayahs)
		}
	}

	// Pass it: section 2 opens.
	p = BuildPath(courses, lessons, nil, map[int]SectionChallenge{1: {CourseID: 1, Passed: true, BestScore: 0.9}}, pathNow, rng)
	if !p.Sections[1].Unlocked || p.Sections[1].Units[0].State != UnitActive || p.Sections[0].Challenge.State != ChallengePassed {
		t.Fatalf("after the challenge: %+v", p.Sections[1])
	}
}

func TestTestingOutASectionOpensItsSurahs(t *testing.T) {
	courses := []LearnCourse{{ID: 1}, {ID: 2}}
	lessons := map[int][]LearnLesson{
		1: {lesson(10, 1, 1, 1, 7, false), lesson(11, 1, 112, 1, 4, false), lesson(12, 1, 113, 1, 5, false)},
		2: {lesson(20, 2, 114, 1, 6, false)},
	}
	passed := map[int]SectionChallenge{1: {CourseID: 1, Passed: true, BestScore: 0.9}}
	p := BuildPath(courses, lessons, nil, passed, pathNow, rand.New(rand.NewSource(3)))
	for _, u := range p.Sections[0].Units {
		if u.State != UnitActive {
			t.Fatalf("a tested-out section keeps every surah playable, got %s", u.State)
		}
	}
	if !p.Sections[1].Unlocked || p.Sections[0].Challenge.State != ChallengePassed || p.Sections[0].Challenge.CanTestOut {
		t.Fatalf("after testing out: %+v", p.Sections[0].Challenge)
	}
}

func TestMasteredUnitStrengthDueAndGold(t *testing.T) {
	l := lesson(10, 1, 112, 1, 4, true)
	fresh := map[[2]int]AyahReview{}
	for a := 1; a <= 4; a++ {
		fresh[[2]int{112, a}] = AyahReview{Repetitions: 3, IntervalDays: 8, DueAt: pathNow.Add(24 * time.Hour)}
	}
	u := buildUnit(l, fresh, pathNow)
	if u.Strength == nil || *u.Strength != 1 || !u.Gold || u.Due != 0 || u.Weak {
		t.Fatalf("fresh unit: %+v", u)
	}

	faded := map[[2]int]AyahReview{}
	for a := 1; a <= 4; a++ {
		faded[[2]int{112, a}] = AyahReview{Repetitions: 1, IntervalDays: 1, DueAt: pathNow.Add(-72 * time.Hour)}
	}
	u = buildUnit(l, faded, pathNow)
	if u.Gold || !u.Weak || u.Due != 4 {
		t.Fatalf("faded unit: %+v strength=%v", u, *u.Strength)
	}

	p := BuildPath([]LearnCourse{{ID: 1}}, map[int][]LearnLesson{1: {l}}, faded, nil, pathNow, rand.New(rand.NewSource(2)))
	if p.DueTotal != 4 {
		t.Fatalf("due total = %d", p.DueTotal)
	}
}
