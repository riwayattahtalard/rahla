package impl

import (
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/service"
)

type insightsService struct {
	repo  domain.InsightsRepository
	units []domain.QaidaUnit
	now   func() time.Time
}

func NewInsightsService(repo domain.InsightsRepository) service.InsightsService {
	return &insightsService{repo: repo, units: domain.QaidaCurriculum(), now: time.Now}
}

func (s *insightsService) Insights() (*domain.Insights, error) {
	in, err := s.repo.Insights(s.now())
	if err != nil {
		return nil, err
	}
	counts, err := s.repo.KidsLessonCounts()
	if err != nil {
		return nil, err
	}
	in.Kids.ByUnit = kidsByUnit(s.units, counts)
	in.Retention.D1, in.Retention.D7, in.Retention.D30 = domain.RetentionRates(in.Retention.Cohorts)
	return in, nil
}

// kidsByUnit: lessons unlock in order, so the children who completed a unit's
// last lesson are the ones who finished the unit.
func kidsByUnit(units []domain.QaidaUnit, lessonCounts map[string]int) []domain.BandCount {
	out := make([]domain.BandCount, 0, len(units))
	for _, u := range units {
		last := u.Lessons[len(u.Lessons)-1].Key
		out = append(out, domain.BandCount{Label: u.Key, Count: lessonCounts[last]})
	}
	return out
}
