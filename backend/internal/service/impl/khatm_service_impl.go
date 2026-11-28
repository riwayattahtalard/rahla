package impl

import (
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/common/logger"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/service"
)

type khatmService struct {
	repo   domain.KhatmRepository
	streak streakUpdater
	garden gardenTender
	now    func() time.Time
}

func NewKhatmService(repo domain.KhatmRepository, streak streakUpdater, garden gardenTender) service.KhatmService {
	return &khatmService{repo: repo, streak: streak, garden: garden, now: time.Now}
}

func dayStart(t time.Time) time.Time {
	y, m, d := t.Date()
	return time.Date(y, m, d, 0, 0, 0, 0, t.Location())
}

func (s *khatmService) build(p *domain.KhatmPlan) (*domain.KhatmStatus, error) {
	done, err := s.repo.DoneDays(p.ID)
	if err != nil {
		return nil, err
	}
	start := dayStart(p.StartDate)
	today := int(dayStart(s.now()).Sub(start).Hours() / 24)
	st := &domain.KhatmStatus{Plan: *p, TodayIdx: today, DoneCount: len(done), Portions: make([]domain.KhatmPortion, p.Days)}
	for i := 0; i < p.Days; i++ {
		from, to := domain.PortionPages(i, p.Days)
		st.Portions[i] = domain.KhatmPortion{DayIndex: i, Date: start.AddDate(0, 0, i), FromPage: from, ToPage: to, Done: done[i]}
		if !done[i] && i <= today {
			st.Behind++
		}
	}
	// Ayah boundaries only for the portions the app shows first (today ± a few),
	// to keep the response light for 365-day plans.
	for i := range st.Portions {
		if i < today-1 || i > today+7 {
			continue
		}
		p := &st.Portions[i]
		if a, b, err := s.repo.PageBounds(p.FromPage, p.ToPage); err == nil {
			p.Start, p.End = a, b
		}
	}
	return st, nil
}

func (s *khatmService) Status(userID string) (*domain.KhatmStatus, error) {
	p, err := s.repo.Active(userID)
	if err != nil || p == nil {
		return nil, err
	}
	return s.build(p)
}

// A plan may start later, but not too far ahead (a Ramadan khatm set up in Sha'ban).
const maxKhatmStartAhead = 90

func (s *khatmService) Start(userID string, days int, startOn *time.Time) (*domain.KhatmStatus, error) {
	if days < 1 || days > 365 {
		return nil, apperror.Validation("days must be between 1 and 365")
	}
	start := dayStart(s.now())
	if startOn != nil {
		y, m, d := startOn.Date()
		on := time.Date(y, m, d, 0, 0, 0, 0, start.Location())
		if on.Before(start) || on.After(start.AddDate(0, 0, maxKhatmStartAhead)) {
			return nil, apperror.Validation("start_date must be between today and 90 days from now")
		}
		start = on
	}
	p, err := s.repo.Create(userID, days, start)
	if err != nil {
		return nil, err
	}
	return s.build(p)
}

func (s *khatmService) MarkDay(userID string, day int, done bool) (*domain.KhatmStatus, error) {
	p, err := s.repo.Active(userID)
	if err != nil {
		return nil, err
	}
	if p == nil {
		return nil, apperror.NotFound("no active khatm plan")
	}
	if day < 0 || day >= p.Days {
		return nil, apperror.Validation("day is outside the plan")
	}
	if err := s.repo.SetDone(p.ID, day, done); err != nil {
		return nil, err
	}
	if done {
		if s.streak != nil {
			if _, err := s.streak.UpdateProgress(userID, s.now()); err != nil {
				logger.Warn().Err(err).Msg("khatm: streak update failed")
			}
		}
		if s.garden != nil {
			if _, err := s.garden.TendGarden(userID, "view_content"); err != nil {
				logger.Warn().Err(err).Msg("khatm: garden update failed")
			}
		}
	}
	st, err := s.build(p)
	if err != nil {
		return nil, err
	}
	if st.DoneCount == p.Days && p.CompletedAt == nil {
		if err := s.repo.Complete(p.ID); err == nil {
			now := s.now()
			st.Plan.CompletedAt = &now
		}
	}
	return st, nil
}

func (s *khatmService) Abandon(userID string) error {
	return s.repo.Deactivate(userID)
}
