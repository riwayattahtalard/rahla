package impl

import (
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/service"
	"time"
)

type innovationService struct {
	repo domain.InnovationRepository
}

func NewInnovationService(repo domain.InnovationRepository) service.InnovationService {
	return &innovationService{repo: repo}
}

func (u *innovationService) GetGarden(userID string) (*domain.GardenState, error) {
	state, err := u.repo.GetGardenState(userID)
	if err != nil {
		return nil, err
	}

	// Decay logic: Water and Sunlight decrease over time if not tended
	hoursSince := time.Since(state.LastTended).Hours()
	if hoursSince > 24 {
		decay := (hoursSince / 24) * 5.0 // 5% decay per day
		state.WaterLevel -= decay
		state.SunlightLevel -= decay

		if state.WaterLevel < 0 {
			state.WaterLevel = 0
		}
		if state.SunlightLevel < 0 {
			state.SunlightLevel = 0
		}

		// Growth logic: If levels are high, growth stage increases
		if state.WaterLevel > 80 && state.SunlightLevel > 80 && state.GrowthStage < 4 {
			state.GrowthStage++
			state.OasisScore += 100
		}

		u.repo.UpdateGardenState(state)
	}

	return state, nil
}

func (u *innovationService) TendGarden(userID, activityType string) (*domain.GardenState, error) {
	state, err := u.repo.GetGardenState(userID)
	if err != nil {
		return nil, err
	}

	switch activityType {
	case "view_content": // Reading Quran
		state.WaterLevel += 10.0
	case "complete_azkar": // Dhikr
		state.SunlightLevel += 10.0
	}

	if state.WaterLevel > 100 {
		state.WaterLevel = 100
	}
	if state.SunlightLevel > 100 {
		state.SunlightLevel = 100
	}

	state.LastTended = time.Now()
	state.OasisScore += 5

	err = u.repo.UpdateGardenState(state)
	return state, err
}

func (u *innovationService) GetCompassGuidance(userID, mood string) ([]domain.GuidanceItem, error) {
	return u.repo.GetGuidance(mood)
}

func (u *innovationService) BroadcastPulse(userID string) error {
	// In a real app, we'd get the country from the user profile
	return u.repo.LogPulse(userID, "Global")
}

func (u *innovationService) GetLivePulses() ([]domain.PulsePoint, error) {
	return u.repo.GetActivePulses()
}
