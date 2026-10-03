package service

import (
	"github.com/SafraouOussema/quarn-backend/internal/domain"
)

type CircleService interface {
	CreateCircle(ownerID, name, description string) (*domain.Circle, error)
	JoinCircle(userID, inviteCode string) error
	LeaveCircle(circleID, userID string) error
	// RemoveMember: the owner removes someone from their circle.
	RemoveMember(circleID, ownerID, memberID string) error
	GetMyCircles(userID string) ([]domain.Circle, error)
	// Every circle-scoped call takes the requesting user: members may read and
	// post reflections, only the owner may change goals and theme.
	GetCircleDetails(circleID, userID string) (*domain.Circle, []domain.CircleProgress, error)
	GetCircleAnalytics(circleID, userID string) (*domain.CircleAnalytics, error)
	GetCircleActivityFeed(circleID, userID string) ([]domain.CircleActivity, error)
	NudgeMilestone(userID, badgeID string) error
	SetCircleGoal(circleID, userID, goalType string, target int, frequency string) error
	GetCircleGoals(circleID, userID string) ([]domain.CircleGoalProgress, error)
	// CheckSharedGoalCompletion: amount is how much the event added (domain.EventAmount).
	CheckSharedGoalCompletion(userID, eventType string, amount int) error
	AddReflection(circleID, userID, content string) error
	GetReflections(circleID, userID string) ([]domain.CircleReflection, error)
	SetTheme(circleID, userID, theme string) error

	// Admin methods
	GetAllCircles() ([]domain.Circle, error)
	DeleteCircle(id string) error
	GetGlobalStats() (map[string]interface{}, error)
}
