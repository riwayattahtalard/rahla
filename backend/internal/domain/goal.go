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


type GoalUsecase interface {
	SetGoal(userID, goalType string, target int, frequency string) error
	GetUserGoals(userID string) ([]GoalProgress, error)
	UpdateStreak(userID, goalType string) error
}

