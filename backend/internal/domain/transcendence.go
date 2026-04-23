package domain

import (
	"context"
	"time"

	"github.com/google/uuid"
)

// Habit represents a spiritual habit configured by the user
type Habit struct {
	ID          uint      `json:"id"`
	UserID      uuid.UUID `json:"user_id"`
	Title       string    `json:"title"`
	Description string    `json:"description"`
	Frequency   string    `json:"frequency"` // daily, weekly, custom
	GoalValue   int       `json:"goal_value"`
	Unit        string    `json:"unit"` // pages, minutes, repetitions
	Icon        string    `json:"icon"`
	Color       string    `json:"color"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
}

// HabitLog tracks daily progress for a specific habit
type HabitLog struct {
	ID        uint      `json:"id"`
	HabitID   uint      `json:"habit_id"`
	UserID    uuid.UUID `json:"user_id"`
	Value     int       `json:"value"`
	Date      time.Time `json:"date"`
	CreatedAt time.Time `json:"created_at"`
}

// TafsirInsight represents AI generated spiritual context
type TafsirInsight struct {
	ID          uint      `json:"id"`
	SurahNumber int       `json:"surah_number"`
	AyahNumber  int       `json:"ayah_number"`
	UserID      uuid.UUID `json:"user_id"`
	Prompt      string    `json:"prompt"`
	Insight     string    `json:"insight"` // AI Response
	Source      string    `json:"source"`  // Gemini, GPT-4, etc.
	CreatedAt   time.Time `json:"created_at"`
}

// TajweedAnalysis tracks recitation feedback
type TajweedAnalysis struct {
	ID         uint      `json:"id"`
	UserID     uuid.UUID `json:"user_id"`
	SurahNum   int       `json:"surah_num"`
	AyahNum    int       `json:"ayah_num"`
	Score      float64   `json:"score"`
	Feedback   string    `json:"feedback"`
	AudioURL   string    `json:"audio_url"`
	CreatedAt  time.Time `json:"created_at"`
}

// PulseEvent represents a live community action
type PulseEvent struct {
	ID        uint      `json:"id"`
	Type      string    `json:"type"` // dhikr, quran, prayer
	Value     int       `json:"value"`
	Country   string    `json:"country"`
	CreatedAt time.Time `json:"created_at"`
}

type TranscendenceRepository interface {
	// Habits
	CreateHabit(ctx context.Context, habit *Habit) error
	GetUserHabits(ctx context.Context, userID string) ([]Habit, error)
	LogHabit(ctx context.Context, log *HabitLog) error

	// Tafsir
	SaveTafsirInsight(ctx context.Context, insight *TafsirInsight) error

	// Tajweed
	SaveTajweedAnalysis(ctx context.Context, analysis *TajweedAnalysis) error

	// Pulse
	CreatePulseEvent(ctx context.Context, event *PulseEvent) error
	GetGlobalPulse(ctx context.Context) (map[string]int, error)
}

type TranscendenceUseCase interface {
	// Habits
	AddHabit(ctx context.Context, userID uuid.UUID, habit *Habit) error
	GetHabits(ctx context.Context, userID uuid.UUID) ([]Habit, error)
	TrackHabit(ctx context.Context, userID uuid.UUID, habitID uint, value int) error

	// Tafsir
	GetTafsirInsight(ctx context.Context, userID uuid.UUID, surah, ayah int) (*TafsirInsight, error)

	// Tajweed
	AnalyzeTajweed(ctx context.Context, userID uuid.UUID, surah, ayah int, audioPath string) (*TajweedAnalysis, error)

	// Pulse
	TriggerPulse(ctx context.Context, eventType string, value int, country string) error
	GetPulseStats(ctx context.Context) (map[string]int, error)
}
