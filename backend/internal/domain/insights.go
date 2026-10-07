package domain

import "time"

// Insights is the admin overview of the Path and kids mode: where learners
// engage, where they stop, and which lessons are hardest.
type Insights struct {
	Engagement struct {
		Learners      int     `json:"learners" db:"learners"`             // users with any XP
		ActiveToday   int     `json:"active_today" db:"active_today"`     // XP earned today (UTC)
		Active7d      int     `json:"active_7d" db:"active_7d"`           //
		GoalMetToday  int     `json:"goal_met_today" db:"goal_met_today"` // users whose goal was met today
		AvgStreak     float64 `json:"avg_streak" db:"avg_streak"`         // among users with a streak
		QuestsClaimed int     `json:"quests_claimed_7d" db:"quests_claimed_7d"`
	} `json:"engagement"`
	XPByDay     []DayValue    `json:"xp_by_day"`    // last 14 days, all users
	StreakBands []BandCount   `json:"streak_bands"` // 0, 1-2, 3-6, 7-29, 30+
	Leagues     []BandCount   `json:"leagues"`      // users per tier
	Goals       []BandCount   `json:"daily_goals"`  // users per chosen goal
	Sections    []SectionStat `json:"sections"`     // the Path funnel
	Hardest     []LessonStat  `json:"hardest_lessons"`
	Kids        struct {
		Profiles      int         `json:"profiles" db:"profiles"`
		Families      int         `json:"families" db:"families"`
		LessonsDone7d int         `json:"lessons_done_7d" db:"lessons_done_7d"`
		AvgStars      float64     `json:"avg_stars" db:"avg_stars"`
		ByUnit        []BandCount `json:"by_unit"` // children who finished each Qaida unit
	} `json:"kids"`
	Retention   Retention `json:"retention"`
	GeneratedAt time.Time `json:"generated_at"`
}

// Retention: of the people who signed up, how many came back 1, 7 and 30
// days later (any activity that day, UTC days). Weekly cohorts; a day counts
// only once it is over.
type Retention struct {
	Cohorts []RetentionCohort `json:"cohorts"`
	// Over all cohorts shown: back on day N / signed up long enough ago. Nil
	// while nobody signed up long enough ago.
	D1  *float64 `json:"d1"`
	D7  *float64 `json:"d7"`
	D30 *float64 `json:"d30"`
}

type RetentionCohort struct {
	Week        string `json:"week" db:"week"` // Monday of the sign-up week
	Signups     int    `json:"signups" db:"signups"`
	D1Eligible  int    `json:"d1_eligible" db:"d1_eligible"`
	D1          int    `json:"d1" db:"d1"`
	D7Eligible  int    `json:"d7_eligible" db:"d7_eligible"`
	D7          int    `json:"d7" db:"d7"`
	D30Eligible int    `json:"d30_eligible" db:"d30_eligible"`
	D30         int    `json:"d30" db:"d30"`
}

// RetentionRates totals the cohorts: returning / eligible for each day.
func RetentionRates(cohorts []RetentionCohort) (d1, d7, d30 *float64) {
	rate := func(back, eligible int) *float64 {
		if eligible == 0 {
			return nil
		}
		r := float64(back) / float64(eligible)
		return &r
	}
	var b1, e1, b7, e7, b30, e30 int
	for _, c := range cohorts {
		b1, e1 = b1+c.D1, e1+c.D1Eligible
		b7, e7 = b7+c.D7, e7+c.D7Eligible
		b30, e30 = b30+c.D30, e30+c.D30Eligible
	}
	return rate(b1, e1), rate(b7, e7), rate(b30, e30)
}

type DayValue struct {
	Day   string `json:"day" db:"day"`
	Value int    `json:"value" db:"value"`
}

type BandCount struct {
	Label string `json:"label" db:"label"`
	Count int    `json:"count" db:"count"`
}

// SectionStat: how many learners started a section, mastered all of it, passed its challenge.
type SectionStat struct {
	CourseID   int     `json:"course_id" db:"course_id"`
	Title      string  `json:"title" db:"title"`
	Lessons    int     `json:"lessons" db:"lessons"`
	Started    int     `json:"started" db:"started"`
	Finished   int     `json:"finished" db:"finished"`
	Challenged int     `json:"challenge_passed" db:"challenge_passed"`
	AvgBest    float64 `json:"avg_challenge_best" db:"avg_challenge_best"`
}

type InsightsRepository interface {
	// Insights computes everything except the kids per-unit breakdown, which
	// needs the curriculum (the service adds it from KidsLessonCounts).
	Insights(now time.Time) (*Insights, error)
	// KidsLessonCounts: children who completed each Qaida lesson key.
	KidsLessonCounts() (map[string]int, error)
}
