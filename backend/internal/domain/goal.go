package domain

import "time"

type Goal struct {
	ID              string     `json:"id" db:"id"`
	UserID          string     `json:"user_id" db:"user_id"`
	GoalType        string     `json:"goal_type" db:"goal_type"` // e.g., "read_ayahs", "complete_azkar", "listen_surahs"
	TargetValue     int        `json:"target_value" db:"target_value"`
	Frequency       string     `json:"frequency" db:"frequency"`
	CurrentStreak   int        `json:"current_streak" db:"current_streak"`
	MaxStreak       int        `json:"max_streak" db:"max_streak"`
	LastCompletedAt *time.Time `json:"last_completed_at" db:"last_completed_at"`
	CreatedAt       time.Time  `json:"created_at" db:"created_at"`
}

type GoalProgress struct {
	Goal
	CurrentValue int     `json:"current_value"`
	ProgressPct  float64 `json:"progress_pct"`
}

type GoalRepository interface {
	Upsert(goal *Goal) error
	GetByUserID(userID string) ([]Goal, error)
	Delete(userID, goalType string) error
	UpdateStreak(userID, goalType string) error
}

// GoalEventTypes maps a goal type to the activity event that makes it progress.
// Shared by personal goals and circle goals.
var GoalEventTypes = map[string]string{
	// The reader reports the verses actually read (on screen long enough):
	// opening a surah used to count as one "verse".
	"read_ayahs":     "read_ayahs",
	"complete_azkar": "complete_azkar",
	"listen_surahs":  "complete_audio",
}

// MaxEventCount bounds the "count" an event may carry (a long surah read in
// one sitting stays under it).
const MaxEventCount = 300

// EventAmount is how much an event moves a goal: its "count" metadata (verses
// read) when it has one, else 1. Queries compute the same (ActivityAmountSQL).
func EventAmount(meta map[string]interface{}) int {
	switch v := meta["count"].(type) {
	case float64:
		if v >= 1 && v <= MaxEventCount && v == float64(int(v)) {
			return int(v)
		}
	case int:
		if v >= 1 && v <= MaxEventCount {
			return v
		}
	}
	return 1
}

// ActivityAmountSQL sums EventAmount over user_activity_logs rows (aliased
// "a" or not): the metadata count when it is a small integer, else 1.
const ActivityAmountSQL = `COALESCE(SUM(CASE WHEN metadata->>'count' ~ '^[0-9]{1,3}$' THEN (metadata->>'count')::int ELSE 1 END), 0)`

// JustReached reports whether the event that added amount took current
// across target (current includes it): each goal is celebrated once.
func JustReached(current, target, amount int) bool {
	return target > 0 && current >= target && current-amount < target
}

// GoalFrequencies are the supported goal periods.
var GoalFrequencies = map[string]bool{"daily": true, "weekly": true, "monthly": true}

// MaxGoalTarget bounds a goal's target value.
const MaxGoalTarget = 100000

// GoalPeriodStart returns the start of the current period (day, ISO week or month) containing now.
func GoalPeriodStart(frequency string, now time.Time) time.Time {
	today := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, now.Location())
	switch frequency {
	case "daily":
		return today
	case "monthly":
		return today.AddDate(0, 0, 1-today.Day())
	}
	weekday := int(today.Weekday())
	if weekday == 0 { // Sunday ends the ISO week
		weekday = 7
	}
	return today.AddDate(0, 0, 1-weekday)
}

// ProgressPct returns current/target as a percentage capped at 100 (0 for an invalid target).
func ProgressPct(current, target int) float64 {
	if target <= 0 {
		return 0
	}
	if pct := float64(current) / float64(target) * 100; pct < 100 {
		return pct
	}
	return 100
}
