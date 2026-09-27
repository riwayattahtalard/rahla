package domain

import (
	"math"
	"math/rand"
	"slices"
	"time"
)

// The Path: the learning map. Each published course is a section, each lesson
// a unit with three steps (listen → read → memory). Mastered units keep a
// "strength" that fades as their ayahs fall due for review, and turn gold once
// every ayah has survived three spaced reviews. A section ends with a
// challenge; passing it opens the next section. The challenge can also be
// taken early from an open section ("test out") to skip what one already knows.

const (
	UnitLocked   = "locked"
	UnitActive   = "active"
	UnitMastered = "mastered"

	ChallengeLocked    = "locked"
	ChallengeAvailable = "available"
	ChallengePassed    = "passed"

	challengeAyahs    = 8   // ayahs drawn for a section challenge
	goldRepetitions   = 3   // spaced reviews each ayah must survive for gold
	goldMinStrength   = 0.9 // …and still be fresh
	weakUnitThreshold = 0.6 // below this a unit shows as fading
)

// UnitSteps are the modes a unit is practised in, in order.
var UnitSteps = []string{LearnModeListen, LearnModeRead, LearnModeMemory}

type PathStep struct {
	Mode string `json:"mode"`
	Done bool   `json:"done"`
}

type PathUnit struct {
	Lesson   LearnLesson `json:"lesson"`
	State    string      `json:"state"`
	Steps    []PathStep  `json:"steps"`
	Strength *float64    `json:"strength"` // mastered units only, 0..1
	Weak     bool        `json:"weak"`     // strength below the fading threshold
	Gold     bool        `json:"gold"`
	Due      int         `json:"due"` // ayahs of this unit due for review now
}

type AyahKey struct {
	SurahNumber int `json:"surah_number"`
	AyahNumber  int `json:"ayah_number"`
}

type PathChallenge struct {
	State     string  `json:"state"`
	BestScore float64 `json:"best_score"`
	// CanTestOut: the section is open but not finished, and the challenge can be
	// taken early to skip it (placement for learners who already know it).
	CanTestOut bool      `json:"can_test_out"`
	Ayahs      []AyahKey `json:"ayahs,omitempty"` // drawn whenever the challenge can be taken
}

type PathSection struct {
	Course    LearnCourse   `json:"course"`
	Unlocked  bool          `json:"unlocked"`
	Mastered  int           `json:"mastered"`
	Units     []PathUnit    `json:"units"`
	Challenge PathChallenge `json:"challenge"`
}

type Path struct {
	Sections []PathSection `json:"sections"`
	DueTotal int           `json:"due_total"`
}

// SectionChallenge is a user's record on one section challenge.
type SectionChallenge struct {
	CourseID  int     `db:"course_id"`
	BestScore float64 `db:"best_score"`
	Passed    bool    `db:"passed"`
}

// AyahStrength estimates how well an ayah is remembered: 1 until its review is
// due, then fading exponentially with how late the review is, relative to its interval.
func AyahStrength(r AyahReview, now time.Time) float64 {
	if now.Before(r.DueAt) {
		return 1
	}
	overdueDays := now.Sub(r.DueAt).Hours() / 24
	interval := math.Max(1, float64(r.IntervalDays))
	return math.Exp(-overdueDays / interval)
}

func lessonAyahs(l LearnLesson) []AyahKey {
	keys := make([]AyahKey, 0, l.AyahEnd-l.AyahStart+1)
	for a := l.AyahStart; a <= l.AyahEnd; a++ {
		keys = append(keys, AyahKey{l.SurahNumber, a})
	}
	return keys
}

func buildUnit(l LearnLesson, reviews map[[2]int]AyahReview, now time.Time) PathUnit {
	u := PathUnit{Lesson: l}
	for _, mode := range UnitSteps {
		done := slices.Contains(l.ModesDone, mode)
		if mode == LearnModeMemory {
			done = l.CompletedAt != nil
		}
		u.Steps = append(u.Steps, PathStep{Mode: mode, Done: done})
	}
	if l.CompletedAt == nil {
		return u
	}

	u.State = UnitMastered
	total, counted := 0.0, 0
	gold := true
	for _, k := range lessonAyahs(l) {
		r, ok := reviews[[2]int{k.SurahNumber, k.AyahNumber}]
		if !ok {
			gold = false
			continue
		}
		st := AyahStrength(r, now)
		total += st
		counted++
		if !now.Before(r.DueAt) {
			u.Due++
		}
		if r.Repetitions < goldRepetitions {
			gold = false
		}
	}
	strength := 1.0
	if counted > 0 {
		strength = total / float64(counted)
	}
	u.Strength = &strength
	u.Weak = strength < weakUnitThreshold
	u.Gold = gold && counted > 0 && strength >= goldMinStrength
	return u
}

// BuildPath lays out the map. lessons are keyed by course id; courses come in
// display order. rng draws the challenge ayahs.
func BuildPath(courses []LearnCourse, lessons map[int][]LearnLesson, reviews map[[2]int]AyahReview,
	challenges map[int]SectionChallenge, now time.Time, rng *rand.Rand) Path {

	var path Path
	previousPassed := true // the first section is open
	for _, c := range courses {
		ls := lessons[c.ID]
		if len(ls) == 0 {
			continue // an empty course would be an impassable gate
		}
		sec := PathSection{Course: c, Unlocked: previousPassed}
		ch := challenges[c.ID]
		previousMastered := true
		var ayahs []AyahKey
		for _, l := range ls {
			u := buildUnit(l, reviews, now)
			if u.State != UnitMastered {
				// A section passed by its challenge (e.g. tested out) opens all its surahs.
				if sec.Unlocked && (previousMastered || ch.Passed) {
					u.State = UnitActive
				} else {
					u.State = UnitLocked
				}
			} else {
				sec.Mastered++
			}
			previousMastered = u.State == UnitMastered
			path.DueTotal += u.Due
			ayahs = append(ayahs, lessonAyahs(l)...)
			sec.Units = append(sec.Units, u)
		}

		sec.Challenge = PathChallenge{State: ChallengeLocked, BestScore: ch.BestScore}
		switch {
		case ch.Passed:
			sec.Challenge.State = ChallengePassed
		case sec.Mastered == len(ls):
			sec.Challenge.State = ChallengeAvailable
		}
		sec.Challenge.CanTestOut = sec.Unlocked && sec.Challenge.State == ChallengeLocked
		if sec.Challenge.State != ChallengeLocked || sec.Challenge.CanTestOut {
			sec.Challenge.Ayahs = drawAyahs(ayahs, challengeAyahs, rng)
		}
		previousPassed = ch.Passed
		path.Sections = append(path.Sections, sec)
	}
	return path
}

func drawAyahs(all []AyahKey, n int, rng *rand.Rand) []AyahKey {
	picked := slices.Clone(all)
	rng.Shuffle(len(picked), func(i, j int) { picked[i], picked[j] = picked[j], picked[i] })
	if len(picked) > n {
		picked = picked[:n]
	}
	// Recite in mushaf order: easier to follow than a random jump around.
	slices.SortFunc(picked, func(a, b AyahKey) int {
		if a.SurahNumber != b.SurahNumber {
			return a.SurahNumber - b.SurahNumber
		}
		return a.AyahNumber - b.AyahNumber
	})
	return picked
}
