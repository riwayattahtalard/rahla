package usecase

import (
	"encoding/json"
	"github.com/username/quarn-backend/internal/domain"
)

type analyticsUsecase struct {
	repo     domain.AnalyticsRepository
	circleUC domain.CircleUsecase
	goalUC   domain.GoalUsecase
}

func NewAnalyticsUsecase(repo domain.AnalyticsRepository, circleUC domain.CircleUsecase, goalUC domain.GoalUsecase) domain.AnalyticsUsecase {
	return &analyticsUsecase{repo: repo, circleUC: circleUC, goalUC: goalUC}
}



func (u *analyticsUsecase) RecordEvent(userID, eventType, entityType, entityID string, metadata map[string]interface{}) error {
	metaJSON, _ := json.Marshal(metadata)
	
	activity := &domain.UserActivity{
		UserID:     userID,
		EventType:  eventType,
		EntityType: entityType,
		EntityID:   entityID,
		Metadata:   metaJSON,
	}
	
	err := u.repo.LogActivity(activity)
	if err != nil { return err }

	// Check for new badges and nudge
	newBadges, _ := u.repo.AwardNewBadges(userID)
	for _, badgeID := range newBadges {
		u.circleUC.NudgeMilestone(userID, badgeID)
	}

	// Check for goal completion and nudge
	goals, _ := u.goalUC.GetUserGoals(userID)
	for _, g := range goals {
		if g.CurrentValue == g.TargetValue {
			// Nudge goal reached
			u.circleUC.NudgeMilestone(userID, "GOAL_MET_" + g.GoalType)
			
			// Update Streak
			u.goalUC.UpdateStreak(userID, g.GoalType)
		}
	}


	// Check shared circle goals
	u.circleUC.CheckSharedGoalCompletion(userID, eventType)



	return nil
}


func (u *analyticsUsecase) GetDashboardData() (*domain.AnalyticsStats, error) {
	return u.repo.GetGlobalStats()
}

func (u *analyticsUsecase) GetUserJourney(userID string) (*domain.SpiritualJourney, error) {
	return u.repo.GetUserJourney(userID)
}

func (u *analyticsUsecase) GetPublicJourney(userID string) (*domain.SpiritualJourney, error) {
	public, err := u.repo.IsJourneyPublic(userID)
	if err != nil || !public {
		return nil, domain.ErrForbidden // Or a custom error
	}
	return u.repo.GetUserJourney(userID)
}

func (u *analyticsUsecase) UpdatePrivacy(userID string, public bool) error {
	return u.repo.UpdatePrivacy(userID, public)
}

func (u *analyticsUsecase) GetMonthlyRecap(userID, month string) (*domain.MonthlyRecap, error) {
	return u.repo.GetMonthlyRecap(userID, month)
}

func (u *analyticsUsecase) GetAudioStats(userID string) (*domain.AudioStats, error) {
	return u.repo.GetAudioStats(userID)
}




