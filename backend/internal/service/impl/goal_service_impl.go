package impl

import (
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/service"
)

// activityCounter is the one analytics query goals need (ISP).
type activityCounter interface {
	GetActivityCount(userID, eventType string, since time.Time) (int, error)
}

type goalService struct {
	repo     domain.GoalRepository
	activity activityCounter
}

func NewGoalService(repo domain.GoalRepository, activity activityCounter) service.GoalService {
	return &goalService{repo: repo, activity: activity}
}

func (u *goalService) SetGoal(userID, goalType string, target int, frequency string) error {
	if domain.GoalEventTypes[goalType] == "" || !domain.GoalFrequencies[frequency] || target < 1 || target > domain.MaxGoalTarget {
		return apperror.Validation("invalid goal: unknown type or frequency, or target out of range")
	}
	return u.repo.Upsert(&domain.Goal{
		UserID:      userID,
		GoalType:    goalType,
		TargetValue: target,
		Frequency:   frequency,
	})
}

func (u *goalService) GetUserGoals(userID string) ([]domain.GoalProgress, error) {
	goals, err := u.repo.GetByUserID(userID)
	if err != nil {
		return nil, err
	}

	progress := make([]domain.GoalProgress, 0, len(goals))
	for _, g := range goals {
		since := domain.GoalPeriodStart(g.Frequency, time.Now())
		current, err := u.activity.GetActivityCount(userID, domain.GoalEventTypes[g.GoalType], since)
		if err != nil {
			return nil, err
		}
		progress = append(progress, domain.GoalProgress{
			Goal:         g,
			CurrentValue: current,
			ProgressPct:  domain.ProgressPct(current, g.TargetValue),
		})
	}
	return progress, nil
}

func (u *goalService) UpdateStreak(userID, goalType string) error {
	return u.repo.UpdateStreak(userID, goalType)
}
