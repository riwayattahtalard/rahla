package domain

import (
	"hash/fnv"
	"math"
	"time"
)

// Gamification rules ("the Path"): one XP currency earned by every kind of
// practice, one daily goal, one streak, consistency leagues and daily quests.
// Everything here is pure so the rules are unit-tested; the service only
// loads state, applies these functions and saves the result.

// Day is a civil date (the user's local calendar day), stored at UTC midnight.
type Day = time.Time

// LocalDay returns the calendar day of t in the given IANA timezone (UTC when unknown).
func LocalDay(t time.Time, timezone string) Day {
	loc, err := time.LoadLocation(timezone)
	if err != nil {
		loc = time.UTC
	}
	y, m, d := t.In(loc).Date()
	return time.Date(y, m, d, 0, 0, 0, 0, time.UTC)
}

// WeekStart is the Monday of the week containing day.
func WeekStart(day Day) Day {
	offset := (int(day.Weekday()) + 6) % 7 // Monday = 0
	return day.AddDate(0, 0, -offset)
}

func daysBetweenDays(a, b Day) int { return int(math.Round(b.Sub(a).Hours() / 24)) }

// ── XP ────────────────────────────────────────────────────────────────────

// XP sources, and the daily cap of the ones that could be farmed.
const (
	XPSourceLearn   = "learn"
	XPSourceAzkar   = "azkar"
	XPSourceReading = "reading"
	XPSourceQuest   = "quest"
)

var XPDailyCaps = map[string]int{XPSourceAzkar: 20, XPSourceReading: 15}

// Daily goal presets offered to the user (XP per day).
var DailyGoals = []int{10, 20, 40, 60}

// ValidDailyGoal reports whether g is one of the presets.
func ValidDailyGoal(g int) bool {
	for _, v := range DailyGoals {
		if v == g {
			return true
		}
	}
	return false
}

// XP per learn mode; a passed session earns a bonus.
const (
	xpListen        = 10
	xpRead          = 10
	xpMemory        = 15
	xpChallenge     = 25
	xpReviewPerAyah = 3
	xpReviewMax     = 30
	xpPassedBonus   = 5
	xpAzkar         = 10
	xpReading       = 5
	QuestRewardXP   = 10
)

// Events whose XP is computed from their metadata.
const EventLearnSession = "learn_session"

func metaInt(meta map[string]interface{}, key string) int {
	switch v := meta[key].(type) {
	case int:
		return v
	case float64:
		return int(v)
	}
	return 0
}

func metaString(meta map[string]interface{}, key string) string {
	s, _ := meta[key].(string)
	return s
}

// XPForEvent is how much an activity is worth, and from which source.
func XPForEvent(eventType, entityType string, meta map[string]interface{}) (source string, xp int) {
	switch eventType {
	case EventLearnSession:
		switch metaString(meta, "mode") {
		case LearnModeListen:
			xp = xpListen
		case LearnModeRead:
			xp = xpRead
		case LearnModeMemory:
			xp = xpMemory
		case LearnModeChallenge:
			xp = xpChallenge
		case LearnModeReview:
			xp = min(xpReviewMax, xpReviewPerAyah*metaInt(meta, "ayahs"))
		}
		if passed, _ := meta["passed"].(bool); passed && xp > 0 {
			xp += xpPassedBonus
		}
		return XPSourceLearn, xp
	case "complete_azkar":
		return XPSourceAzkar, xpAzkar
	case "view_content":
		// Recitation practice logs its own learn_session: don't pay twice.
		if entityType == "surah" && metaString(meta, "source") != "learn" {
			return XPSourceReading, xpReading
		}
	}
	return "", 0
}

// ── Daily counters (what quests measure) ─────────────────────────────────

const (
	CounterLearnSessions = "learn_sessions"
	CounterReviewAyahs   = "review_ayahs"
	CounterPerfectAyahs  = "perfect_ayahs"
	CounterAzkar         = "azkar"
	CounterXP            = "xp"
)

// CountersForEvent lists the counters an event moves.
func CountersForEvent(eventType string, meta map[string]interface{}) map[string]int {
	switch eventType {
	case EventLearnSession:
		c := map[string]int{CounterLearnSessions: 1}
		if metaString(meta, "mode") == LearnModeReview {
			c[CounterReviewAyahs] = metaInt(meta, "ayahs")
		}
		if p := metaInt(meta, "perfect"); p > 0 {
			c[CounterPerfectAyahs] = p
		}
		return c
	case "complete_azkar":
		return map[string]int{CounterAzkar: 1}
	}
	return nil
}

// ── Streak ────────────────────────────────────────────────────────────────

const (
	MaxStreakFreezes = 2
	FreezeEveryDays  = 7 // a freeze is earned every 7 streak days
)

// StreakState is the part of the user's progress the streak rules touch.
type StreakState struct {
	Current     int
	Longest     int
	LastGoalDay *Day
	Freezes     int
}

// ReachGoal applies "today's goal was just met". Missed days since the last
// goal day are covered by freezes when there are enough; otherwise the streak
// restarts. Returns the days that consumed a freeze.
func ReachGoal(s StreakState, today Day) (StreakState, []Day) {
	if s.LastGoalDay != nil && !s.LastGoalDay.Before(today) {
		return s, nil // already counted today
	}
	var frozen []Day
	switch {
	case s.LastGoalDay == nil:
		s.Current = 1
	default:
		missed := daysBetweenDays(*s.LastGoalDay, today) - 1
		if missed == 0 {
			s.Current++
		} else if missed <= s.Freezes {
			for i := 1; i <= missed; i++ {
				frozen = append(frozen, s.LastGoalDay.AddDate(0, 0, i))
			}
			s.Freezes -= missed
			s.Current++
		} else {
			s.Current = 1
		}
	}
	if s.Current%FreezeEveryDays == 0 && s.Freezes < MaxStreakFreezes {
		s.Freezes++
	}
	if s.Current > s.Longest {
		s.Longest = s.Current
	}
	d := today
	s.LastGoalDay = &d
	return s, frozen
}

// EffectiveStreak is the streak to display today: still alive when the gap
// since the last goal day can be covered by freezes.
func EffectiveStreak(s StreakState, today Day) int {
	if s.LastGoalDay == nil {
		return 0
	}
	missed := daysBetweenDays(*s.LastGoalDay, today) - 1 // today itself isn't missed yet
	if missed <= s.Freezes {
		return s.Current
	}
	return 0
}

// ── Leagues ───────────────────────────────────────────────────────────────

// Leagues reward consistency, not beating others: a week with the goal met on
// 5+ days moves you up, a week with 0-1 such days moves you down.
var LeagueTiers = []string{"seed", "sprout", "palm", "lantern", "crescent", "star"}

const (
	LeaguePromoteDays = 5
	LeagueDemoteDays  = 1
)

// NextTier applies one finished week.
func NextTier(tier, daysMet int) (next, change int) {
	switch {
	case daysMet >= LeaguePromoteDays && tier < len(LeagueTiers)-1:
		return tier + 1, 1
	case daysMet <= LeagueDemoteDays && tier > 0:
		return tier - 1, -1
	}
	return tier, 0
}

// ── Quests ────────────────────────────────────────────────────────────────

type Quest struct {
	Key      string `json:"key"`
	Counter  string `json:"counter"`
	Target   int    `json:"target"`
	Progress int    `json:"progress"`
	Claimed  bool   `json:"claimed"`
	RewardXP int    `json:"reward_xp"`
}

// Quests that can be drawn after the XP one.
var questPool = []Quest{
	{Key: "sessions_2", Counter: CounterLearnSessions, Target: 2},
	{Key: "sessions_3", Counter: CounterLearnSessions, Target: 3},
	{Key: "review_5", Counter: CounterReviewAyahs, Target: 5},
	{Key: "review_10", Counter: CounterReviewAyahs, Target: 10},
	{Key: "perfect_1", Counter: CounterPerfectAyahs, Target: 1},
	{Key: "perfect_3", Counter: CounterPerfectAyahs, Target: 3},
	{Key: "azkar_1", Counter: CounterAzkar, Target: 1},
}

// DailyQuests draws today's three quests: always "earn XP" (scaled to the
// goal), then two different kinds from the pool. Deterministic per user and
// day, so every request of the day sees the same quests.
func DailyQuests(userID string, day Day, dailyGoal int) []Quest {
	xpTarget := int(math.Ceil(float64(dailyGoal)*1.5/5)) * 5
	quests := []Quest{{Key: "xp", Counter: CounterXP, Target: xpTarget, RewardXP: QuestRewardXP}}

	h := fnv.New32a()
	h.Write([]byte(userID + day.Format("2006-01-02")))
	seed := h.Sum32()
	used := map[string]bool{}
	for i := 0; len(quests) < 3 && i < len(questPool)*4; i++ {
		q := questPool[(int(seed)+i*5)%len(questPool)]
		if used[q.Counter] {
			continue
		}
		used[q.Counter] = true
		q.RewardXP = QuestRewardXP
		quests = append(quests, q)
	}
	return quests
}

// ── Progress summary (API shape) ──────────────────────────────────────────

type UserProgress struct {
	UserID        string `db:"user_id"`
	DailyGoal     int    `db:"daily_goal"`
	GoalSet       bool   `db:"goal_set"`
	Timezone      string `db:"timezone"`
	TotalXP       int    `db:"total_xp"`
	CurrentStreak int    `db:"current_streak"`
	LongestStreak int    `db:"longest_streak"`
	LastGoalDay   *Day   `db:"last_goal_day"`
	Freezes       int    `db:"freezes"`
	LeagueTier    int    `db:"league_tier"`
	LeagueWeek    *Day   `db:"league_week"`
	LeagueChange  int    `db:"league_change"`
}

func (p *UserProgress) Streak() StreakState {
	return StreakState{Current: p.CurrentStreak, Longest: p.LongestStreak, LastGoalDay: p.LastGoalDay, Freezes: p.Freezes}
}

func (p *UserProgress) SetStreak(s StreakState) {
	p.CurrentStreak, p.LongestStreak, p.LastGoalDay, p.Freezes = s.Current, s.Longest, s.LastGoalDay, s.Freezes
}

type StreakDay struct {
	Day    string `json:"day"` // YYYY-MM-DD
	XP     int    `json:"xp"`
	Met    bool   `json:"met"`
	Frozen bool   `json:"frozen"`
}

type ProgressSummary struct {
	Today     string `json:"today"` // YYYY-MM-DD in the user's timezone
	TotalXP   int    `json:"total_xp"`
	TodayXP   int    `json:"today_xp"`
	DailyGoal int    `json:"daily_goal"`
	GoalSet   bool   `json:"goal_set"`
	Streak    struct {
		Current int         `json:"current"`
		Longest int         `json:"longest"`
		Freezes int         `json:"freezes"`
		Week    []StreakDay `json:"week"` // Monday → Sunday of this week
	} `json:"streak"`
	League struct {
		Tier       int    `json:"tier"`
		Name       string `json:"name"`
		DaysMet    int    `json:"days_met"` // this week
		PromoteAt  int    `json:"promote_at"`
		DemoteAt   int    `json:"demote_at"`
		LastChange int    `json:"last_change"`
	} `json:"league"`
	Quests []Quest `json:"quests"`
}

// LeagueMember is one row of a circle's weekly league table.
type LeagueMember struct {
	UserID   string `json:"-" db:"user_id"`
	Name     string `json:"name" db:"name"`
	WeekXP   int    `json:"week_xp" db:"week_xp"`
	DaysMet  int    `json:"days_met" db:"days_met"`
	Tier     int    `json:"tier" db:"tier"`
	IsMe     bool   `json:"is_me" db:"-"`
	TierName string `json:"tier_name" db:"-"`
}

type CircleLeague struct {
	CircleID string         `json:"circle_id" db:"circle_id"`
	Name     string         `json:"name" db:"name"`
	Members  []LeagueMember `json:"members"`
}

// DayXPReader reads XP already earned on a day, inside the award transaction
// (source "" = all sources).
type DayXPReader func(day Day, source string) (int, error)

type ProgressRepository interface {
	// Get returns the user's progress row, creating it with defaults if needed.
	Get(userID string) (*UserProgress, error)
	// Award locks the user's progress row, lets apply decide what to write
	// (the domain rules), then writes the XP, counters, frozen days and the
	// updated row in the same transaction.
	Award(userID string, apply func(p *UserProgress, read DayXPReader) (AwardPlan, error)) (*UserProgress, error)
	SaveSettings(userID string, dailyGoal *int, timezone *string) error
	SaveLeague(userID string, tier int, week Day, change int) error
	DayXP(userID string, from, to Day) (map[string]int, error)       // "YYYY-MM-DD" → XP (all sources)
	Counters(userID string, day Day) (map[string]int, error)         // counter → value
	FrozenDays(userID string, from, to Day) (map[string]bool, error) // "YYYY-MM-DD"
	ClaimedQuests(userID string, day Day) (map[string]bool, error)
	ClaimQuest(userID string, day Day, key string) (bool, error) // false when already claimed
	CircleLeagues(userID string, week Day) ([]CircleLeague, error)
}

// AwardPlan is what one award writes, computed by the domain rules.
type AwardPlan struct {
	Day      Day
	Source   string
	XP       int
	Counters map[string]int
	Frozen   []Day
}
