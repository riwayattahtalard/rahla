package impl

import (
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/service"
	"time"
)

type goalService struct {
	repo          domain.GoalRepository
	analyticsRepo domain.AnalyticsRepository
}

func NewGoalService(repo domain.GoalRepository, analyticsRepo domain.AnalyticsRepository) service.GoalService {
	return &goalService{repo: repo, analyticsRepo: analyticsRepo}
}

func (u *goalService) SetGoal(userID, goalType string, target int, frequency string) error {
	goal := &domain.Goal{
		UserID:      userID,
		GoalType:    goalType,
		TargetValue: target,
		Frequency:   frequency,
	}
	return u.repo.Upsert(goal)
}

func (u *goalService) GetUserGoals(userID string) ([]domain.GoalProgress, error) {
	goals, err := u.repo.GetByUserID(userID)
	if err != nil {
		return nil, err
	}

	var progress []domain.GoalProgress
	for _, g := range goals {
		current := u.calculateCurrentValue(userID, g.GoalType, g.Frequency)
		pct := (float64(current) / float64(g.TargetValue)) * 100
		if pct > 100 { pct = 100 }

		progress = append(progress, domain.GoalProgress{
			Goal:         g,
			CurrentValue: current,
			ProgressPct:  pct,
		})
	}

	return progress, nil
}

func (u *goalService) calculateCurrentValue(userID, goalType, frequency string) int {
	var since time.Time
	if frequency == "daily" {
		since = time.Now().Truncate(24 * time.Hour)
	} else {
		// Weekly (starting from Monday)
		now := time.Now()
		weekday := int(now.Weekday())
		if weekday == 0 { weekday = 7 } // Sunday
		since = now.AddDate(0, 0, -(weekday - 1)).Truncate(24 * time.Hour)
	}

	eventType := ""
	switch goalType {
	case "read_ayahs": eventType = "view_content"
	case "complete_azkar": eventType = "complete_azkar"
	case "listen_surahs": eventType = "complete_audio"
	}

	count, _ := u.analyticsRepo.GetActivityCount(userID, eventType, since)
	return count
}

func (u *goalService) UpdateStreak(userID, goalType string) error {
	return u.repo.UpdateStreak(userID, goalType)
}


