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
	GeneratedAt time.Time `json:"generated_at"`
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
