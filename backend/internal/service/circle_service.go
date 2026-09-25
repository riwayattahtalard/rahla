package service

import (
	"github.com/SafraouOussema/quarn-backend/internal/domain"
)

type CircleService interface {
	CreateCircle(ownerID, name, description string) (*domain.Circle, error)
	JoinCircle(userID, inviteCode string) error
	LeaveCircle(circleID, userID string) error
	GetMyCircles(userID string) ([]domain.Circle, error)
	GetCircleDetails(circleID string) (*domain.Circle, []domain.CircleProgress, error)
	GetCircleAnalytics(circleID, userID string) (*domain.CircleAnalytics, error)
	GetCircleActivityFeed(circleID string) ([]domain.CircleActivity, error)
	NudgeMilestone(userID, badgeID string) error
	SetCircleGoal(circleID, goalType string, target int, frequency string) error
	GetCircleGoals(circleID string) ([]domain.CircleGoalProgress, error)
	CheckSharedGoalCompletion(userID, eventType string) error
	AddReflection(circleID, userID, content string) error
	GetReflections(circleID string) ([]domain.CircleReflection, error)
	SetTheme(circleID, theme string) error

	// Admin methods
	GetAllCircles() ([]domain.Circle, error)
	DeleteCircle(id string) error
	GetGlobalStats() (map[string]interface{}, error)
}
