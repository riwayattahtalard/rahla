package service

import (
	"github.com/SafraouOussema/quarn-backend/internal/domain"
)

type GoalService interface {
	SetGoal(userID, goalType string, target int, frequency string) error
	GetUserGoals(userID string) ([]domain.GoalProgress, error)
	UpdateStreak(userID, goalType string) error
}
