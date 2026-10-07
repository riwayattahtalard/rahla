package domain

import (
	"encoding/json"
	"time"
)

type UserActivity struct {
	ID         int             `json:"id" db:"id"`
	UserID     string          `json:"user_id" db:"user_id"`
	EventType  string          `json:"event_type" db:"event_type"`
	EntityType string          `json:"entity_type" db:"entity_type"`
	EntityID   string          `json:"entity_id" db:"entity_id"`
	Metadata   json.RawMessage `json:"metadata" db:"metadata"`
	CreatedAt  time.Time       `json:"created_at" db:"created_at"`
}

// ClientEventTypes are the events the app may report itself (POST
// /analytics/log). Everything that pays XP for practice, completes azkar or
// moves goals is recorded by the server where it happens (learn sessions,
// azkar completion), so a client can't forge it.
var ClientEventTypes = map[string]bool{
	"view_content":    true, // a surah or juz opened in the reader
	"read_ayahs":      true, // verses read in the reader (metadata.count)
	"play_audio":      true,
	"complete_audio":  true,
	"view_adhkar":     true,
	"complete_adhkar": true, // reached the end of a dhikr list (stats only)
	"app_open":        true, // the app opened, once a day (retention only)
}

// Bounds on what a client event may carry.
const (
	MaxClientEntityLen   = 64
	MaxClientMetadataLen = 2048
)

type AnalyticsStats struct {
	TotalUsers        int            `json:"total_users"`
	ActiveToday       int            `json:"active_today"`
	MostPopularAzkar  []PopularItem  `json:"most_popular_azkar"`
	PeakActivityHours []ActivityHour `json:"peak_activity_hours"`
}

type PopularItem struct {
	Name  string `json:"name" db:"name"`
	Count int    `json:"count" db:"count"`
}

type ActivityHour struct {
	Hour  int `json:"hour" db:"hour"`
	Count int `json:"count" db:"count"`
}

type SpiritualJourney struct {
	CurrentStreak       int                   `json:"current_streak"`
	LongestStreak       int                   `json:"longest_streak"`
	ActivityHeatmap     []DailyCount          `json:"activity_heatmap"`
	ReadingStats        []ReadingStat         `json:"reading_stats"`
	CompletionPct       float64               `json:"completion_pct"`
	Badges              []AwardedBadge        `json:"badges"`
	IsPublic            bool                  `json:"is_public"`
	Predictions         []MilestonePrediction `json:"predictions"`
	SpiritualRhythm     []RhythmPoint         `json:"spiritual_rhythm"`
	GrowthMindset       []ThematicPoint       `json:"growth_mindset"`
	SpiritualResilience float64               `json:"spiritual_resilience"`
	TadabburDepth       float64               `json:"tadabbur_depth"`
}

type RhythmPoint struct {
	Window string `json:"window"`
	Count  int    `json:"count"`
}

type ThematicPoint struct {
	Theme string `json:"theme"`
	Value int    `json:"value"`
}

type MilestonePrediction struct {
	Name        string  `json:"name"`
	Remaining   string  `json:"remaining"`
	ProgressPct float64 `json:"progress_pct"`
	Icon        string  `json:"icon"`
}

type AwardedBadge struct {
	ID          string    `json:"id" db:"id"`
	Name        string    `json:"name" db:"name"`
	Description string    `json:"description" db:"description"`
	Icon        string    `json:"icon" db:"icon"`
	AwardedAt   time.Time `json:"awarded_at" db:"awarded_at"`
}

type DailyCount struct {
	Date  string `json:"date" db:"date"`
	Count int    `json:"count" db:"count"`
}

type MonthlyRecap struct {
	Month          string         `json:"month"`
	TotalDays      int            `json:"total_days"`
	TotalAyahs     int            `json:"total_ayahs"`
	TotalAzkar     int            `json:"total_azkar"`
	TotalAudio     int            `json:"total_audio"`
	BadgesEarned   []AwardedBadge `json:"badges_earned"`
	ActivityTrends []DailyCount   `json:"activity_trends"`
}

type ReadingStat struct {
	Category string `json:"category"`
	Value    int    `json:"value"`
}

type AudioStats struct {
	TotalListeningTime int           `json:"total_listening_time"` // in minutes
	TopReciters        []ReciterStat `json:"top_reciters"`
	TopSurahs          []SurahStat   `json:"top_surahs"`
}

type ReciterStat struct {
	Name  string `json:"name" db:"name"`
	Count int    `json:"count" db:"count"`
}

type SurahStat struct {
	Name  string `json:"name" db:"name"`
	Count int    `json:"count" db:"count"`
}

type AnalyticsRepository interface {
	LogActivity(activity *UserActivity) error
	GetGlobalStats() (*AnalyticsStats, error)
	GetUserJourney(userID string) (*SpiritualJourney, error)
	IsJourneyPublic(userID string) (bool, error)
	UpdatePrivacy(userID string, public bool) error
	GetMonthlyRecap(userID, month string) (*MonthlyRecap, error)
	AwardNewBadges(userID string) ([]string, error)
	GetAudioStats(userID string) (*AudioStats, error)
	GetActivityCount(userID, eventType string, since time.Time) (int, error)
}
