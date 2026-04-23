package domain

import (
	"time"
)

type Circle struct {
	ID          string    `json:"id" db:"id"`
	Name        string    `json:"name" db:"name"`
	Description string    `json:"description" db:"description"`
	OwnerID     string    `json:"owner_id" db:"owner_id"`
	InviteCode  string    `json:"invite_code" db:"invite_code"`
	CreatedAt   time.Time     `json:"created_at" db:"created_at"`
	MemberCount int           `json:"member_count" db:"member_count"`
	Theme       string        `json:"theme" db:"theme"`
	Badges      []CircleBadge `json:"badges,omitempty"`
}



type CircleMember struct {
	CircleID string    `json:"circle_id" db:"circle_id"`
	UserID   string    `json:"user_id" db:"user_id"`
	JoinedAt time.Time `json:"joined_at" db:"joined_at"`
	FullName string    `json:"full_name" db:"full_name"` // Joined from users table
}

type CircleProgress struct {
	UserID        string  `json:"user_id"`
	FullName      string  `json:"full_name"`
	CurrentStreak int     `json:"current_streak"`
	CompletionPct float64 `json:"completion_pct"`
	LastActive    string  `json:"last_active"`
}

type CircleAnalytics struct {
	Labels          []string               `json:"labels"`
	Average         []float64              `json:"average"`
	User            []float64              `json:"user"`
	GoalLeaderboard []GoalLeaderboardEntry `json:"goal_leaderboard"`
}

type GoalLeaderboardEntry struct {
	UserName string `json:"user_name"`
	GoalsMet int    `json:"goals_met"`
	LastGoal string `json:"last_goal"`
}

type CircleGoal struct {
	ID              string     `json:"id" db:"id"`
	CircleID        string     `json:"circle_id" db:"circle_id"`
	GoalType        string     `json:"goal_type" db:"goal_type"`
	TargetValue     int        `json:"target_value" db:"target_value"`
	Frequency       string     `json:"frequency" db:"frequency"`
	CurrentStreak   int        `json:"current_streak" db:"current_streak"`
	MaxStreak       int        `json:"max_streak" db:"max_streak"`
	LastCompletedAt *time.Time `json:"last_completed_at" db:"last_completed_at"`
	CreatedAt       time.Time  `json:"created_at" db:"created_at"`
}


type CircleGoalProgress struct {
	CircleGoal
	CurrentValue int                  `json:"current_value"`
	ProgressPct  float64              `json:"progress_pct"`
	Contributions []MemberContribution `json:"contributions"`
}

type MemberContribution struct {
	UserName string `json:"user_name"`
	Value    int    `json:"value"`
	Pct      float64 `json:"pct"`
}




type CircleActivity struct {
	ID           string    `json:"id"`
	CircleID     string    `json:"circle_id"`
	UserID       string    `json:"user_id"`
	UserName     string    `json:"user_name"`
	ActivityType string    `json:"activity_type"`
	Metadata     string    `json:"metadata"` // JSON string
	CreatedAt    time.Time `json:"created_at"`
}

type CircleBadge struct {
	ID        string    `json:"id" db:"id"`
	CircleID  string    `json:"circle_id" db:"circle_id"`
	Name      string    `json:"name" db:"badge_name"`
	Icon      string    `json:"icon" db:"icon"`
	AwardedAt time.Time `json:"awarded_at" db:"awarded_at"`
}

type CircleReflection struct {
	ID        string    `json:"id"`
	CircleID  string    `json:"circle_id"`
	UserID    string    `json:"user_id"`
	UserName  string    `json:"user_name"`
	Content   string    `json:"content"`
	CreatedAt time.Time `json:"created_at"`
}




type CircleRepository interface {
	Create(circle *Circle) error
	GetByID(id string) (*Circle, error)
	GetByInviteCode(code string) (*Circle, error)
	AddMember(circleID, userID string) error
	RemoveMember(circleID, userID string) error
	GetUserCircles(userID string) ([]Circle, error)
	GetMembers(circleID string) ([]CircleMember, error)
	GetCircleLeaderboard(circleID string) ([]CircleProgress, error)
	GetCircleWeeklyActivity(circleID string) ([]DailyCount, error)
	LogActivity(activity *CircleActivity) error
	GetActivities(circleID string) ([]CircleActivity, error)
	GetGoalLeaderboard(circleID string) ([]GoalLeaderboardEntry, error)
	UpsertGoal(goal *CircleGoal) error
	GetGoals(circleID string) ([]CircleGoal, error)
	GetCircleMemberActivityCount(circleID, eventType string, since time.Time) (int, error)
	GetCircleGoalContributions(circleID, eventType string, since time.Time) ([]MemberContribution, error)

	AwardCircleBadge(badge *CircleBadge) error
	GetCircleBadges(circleID string) ([]CircleBadge, error)
	GetTotalCircleGoalHits(circleID string) (int, error)
	AddReflection(circleID, userID, content string) error
	GetReflections(circleID string) ([]CircleReflection, error)
	UpdateStreak(circleID, goalType string) error
	SetTheme(circleID, theme string) error

	// Admin methods
	GetAllCircles() ([]Circle, error)
	Delete(id string) error
	GetGlobalStats() (map[string]interface{}, error)
}







type CircleUsecase interface {
	CreateCircle(ownerID, name, description string) (*Circle, error)
	JoinCircle(userID, inviteCode string) error
	LeaveCircle(circleID, userID string) error
	GetMyCircles(userID string) ([]Circle, error)
	GetCircleDetails(circleID string) (*Circle, []CircleProgress, error)
	GetCircleAnalytics(circleID, userID string) (*CircleAnalytics, error)
	GetCircleActivityFeed(circleID string) ([]CircleActivity, error)
	NudgeMilestone(userID, badgeID string) error
	SetCircleGoal(circleID, goalType string, target int, frequency string) error
	GetCircleGoals(circleID string) ([]CircleGoalProgress, error)
	CheckSharedGoalCompletion(userID, eventType string) error
	AddReflection(circleID, userID, content string) error
	GetReflections(circleID string) ([]CircleReflection, error)
	SetTheme(circleID, theme string) error

	// Admin methods
	GetAllCircles() ([]Circle, error)
	DeleteCircle(id string) error
	GetGlobalStats() (map[string]interface{}, error)
}




