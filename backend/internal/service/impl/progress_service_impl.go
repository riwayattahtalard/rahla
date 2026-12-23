package impl

import (
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/service"
)

type progressService struct {
	repo domain.ProgressRepository
	now  func() time.Time
}

func NewProgressService(repo domain.ProgressRepository) service.ProgressService {
	return &progressService{repo: repo, now: time.Now}
}

const dayKey = "2006-01-02"

// AwardForEvent turns an activity into XP and counters, and moves the streak
// when the XP makes today's goal. Everything happens on the locked progress
// row, so two events at once can't both "reach" the goal.
func (s *progressService) AwardForEvent(userID, eventType, entityType string, meta map[string]interface{}) error {
	source, xp := domain.XPForEvent(eventType, entityType, meta)
	counters := domain.CountersForEvent(eventType, meta)
	if xp == 0 && len(counters) == 0 {
		return nil
	}
	// Counted on the day it was done: an action sent later by the outbox too.
	return s.award(userID, source, xp, counters, domain.OccurredAt(meta, s.now()))
}

func (s *progressService) award(userID, source string, xp int, counters map[string]int, at time.Time) error {
	_, err := s.repo.Award(userID, func(p *domain.UserProgress, read domain.DayXPReader) (domain.AwardPlan, error) {
		today := domain.LocalDay(at, p.Timezone)
		plan := domain.AwardPlan{Day: today, Source: source, Counters: counters}

		if limit, capped := domain.XPDailyCaps[source]; capped && xp > 0 {
			earned, err := read(today, source)
			if err != nil {
				return plan, err
			}
			xp = max(0, min(xp, limit-earned))
		}
		if xp == 0 {
			return plan, nil
		}
		before, err := read(today, "")
		if err != nil {
			return plan, err
		}
		plan.XP = xp
		if source != domain.XPSourceQuest { // quest rewards don't feed the "earn XP" quest
			plan.Counters = withCounter(plan.Counters, domain.CounterXP, xp)
		}
		p.TotalXP += xp

		if before < p.DailyGoal && before+xp >= p.DailyGoal {
			streak, frozen := domain.ReachGoal(p.Streak(), today)
			p.SetStreak(streak)
			plan.Frozen = frozen
		}
		return plan, nil
	})
	return err
}

// withCounter adds v to a counter without mutating the caller's map.
func withCounter(counters map[string]int, key string, v int) map[string]int {
	out := make(map[string]int, len(counters)+1)
	for k, c := range counters {
		out[k] = c
	}
	out[key] += v
	return out
}

// rollLeague applies the weeks finished since the last visit (lazily: no cron).
func (s *progressService) rollLeague(userID string, p *domain.UserProgress, today domain.Day) error {
	thisWeek := domain.WeekStart(today)
	if p.LeagueWeek == nil {
		p.LeagueWeek = &thisWeek
		return s.repo.SaveLeague(userID, p.LeagueTier, thisWeek, 0)
	}
	if !p.LeagueWeek.Before(thisWeek) {
		return nil
	}
	tier, change := p.LeagueTier, 0
	week := *p.LeagueWeek
	for week.Before(thisWeek) {
		met, err := s.daysMet(userID, p.DailyGoal, week)
		if err != nil {
			return err
		}
		tier, change = domain.NextTier(tier, met)
		week = week.AddDate(0, 0, 7)
	}
	p.LeagueTier, p.LeagueWeek, p.LeagueChange = tier, &thisWeek, change
	return s.repo.SaveLeague(userID, tier, thisWeek, change)
}

func (s *progressService) daysMet(userID string, goal int, week domain.Day) (int, error) {
	xp, err := s.repo.DayXP(userID, week, week.AddDate(0, 0, 6))
	if err != nil {
		return 0, err
	}
	met := 0
	for _, v := range xp {
		if v >= goal {
			met++
		}
	}
	return met, nil
}

func (s *progressService) Summary(userID string) (*domain.ProgressSummary, error) {
	p, err := s.repo.Get(userID)
	if err != nil {
		return nil, err
	}
	today := domain.LocalDay(s.now(), p.Timezone)
	if err := s.rollLeague(userID, p, today); err != nil {
		return nil, err
	}

	week := domain.WeekStart(today)
	weekEnd := week.AddDate(0, 0, 6)
	xp, err := s.repo.DayXP(userID, week, weekEnd)
	if err != nil {
		return nil, err
	}
	frozen, err := s.repo.FrozenDays(userID, week, weekEnd)
	if err != nil {
		return nil, err
	}

	sum := &domain.ProgressSummary{Today: today.Format(dayKey), TotalXP: p.TotalXP, DailyGoal: p.DailyGoal, GoalSet: p.GoalSet}
	sum.TodayXP = xp[today.Format(dayKey)]
	sum.Streak.Current = domain.EffectiveStreak(p.Streak(), today)
	sum.Streak.Longest = p.LongestStreak
	sum.Streak.Freezes = p.Freezes
	for i := 0; i < 7; i++ {
		key := week.AddDate(0, 0, i).Format(dayKey)
		met := xp[key] >= p.DailyGoal
		if met {
			sum.League.DaysMet++
		}
		sum.Streak.Week = append(sum.Streak.Week, domain.StreakDay{Day: key, XP: xp[key], Met: met, Frozen: frozen[key]})
	}
	sum.League.Tier = p.LeagueTier
	sum.League.Name = domain.LeagueTiers[p.LeagueTier]
	sum.League.PromoteAt = domain.LeaguePromoteDays
	sum.League.DemoteAt = domain.LeagueDemoteDays
	sum.League.LastChange = p.LeagueChange

	if sum.Quests, err = s.quests(userID, p, today); err != nil {
		return nil, err
	}
	return sum, nil
}

func (s *progressService) quests(userID string, p *domain.UserProgress, today domain.Day) ([]domain.Quest, error) {
	counters, err := s.repo.Counters(userID, today)
	if err != nil {
		return nil, err
	}
	claimed, err := s.repo.ClaimedQuests(userID, today)
	if err != nil {
		return nil, err
	}
	quests := domain.DailyQuests(userID, today, p.DailyGoal)
	for i := range quests {
		quests[i].Progress = min(counters[quests[i].Counter], quests[i].Target)
		quests[i].Claimed = claimed[quests[i].Key]
	}
	return quests, nil
}

func (s *progressService) UpdateSettings(userID string, dailyGoal *int, timezone *string) (*domain.ProgressSummary, error) {
	if dailyGoal != nil && !domain.ValidDailyGoal(*dailyGoal) {
		return nil, apperror.Validation("daily goal must be 10, 20, 40 or 60")
	}
	if timezone != nil {
		if _, err := time.LoadLocation(*timezone); err != nil || len(*timezone) > 64 || *timezone == "" {
			return nil, apperror.Validation("unknown timezone")
		}
	}
	if err := s.repo.SaveSettings(userID, dailyGoal, timezone); err != nil {
		return nil, err
	}
	return s.Summary(userID)
}

// ClaimQuest opens a finished quest's chest: its XP counts like any other XP.
func (s *progressService) ClaimQuest(userID, key string) (*domain.ProgressSummary, error) {
	p, err := s.repo.Get(userID)
	if err != nil {
		return nil, err
	}
	today := domain.LocalDay(s.now(), p.Timezone)
	quests, err := s.quests(userID, p, today)
	if err != nil {
		return nil, err
	}
	var quest *domain.Quest
	for i := range quests {
		if quests[i].Key == key {
			quest = &quests[i]
		}
	}
	if quest == nil {
		return nil, apperror.NotFound("no such quest today")
	}
	if quest.Progress < quest.Target {
		return nil, apperror.Validation("this quest isn't finished yet")
	}
	fresh, err := s.repo.ClaimQuest(userID, today, key)
	if err != nil {
		return nil, err
	}
	if fresh {
		if err := s.award(userID, domain.XPSourceQuest, quest.RewardXP, nil, s.now()); err != nil {
			return nil, err
		}
	}
	return s.Summary(userID)
}

func (s *progressService) Leagues(userID string) ([]domain.CircleLeague, error) {
	p, err := s.repo.Get(userID)
	if err != nil {
		return nil, err
	}
	week := domain.WeekStart(domain.LocalDay(s.now(), p.Timezone))
	leagues, err := s.repo.CircleLeagues(userID, week)
	if err != nil {
		return nil, err
	}
	for i := range leagues {
		for j := range leagues[i].Members {
			m := &leagues[i].Members[j]
			m.IsMe = m.UserID == userID
			if m.Tier >= 0 && m.Tier < len(domain.LeagueTiers) {
				m.TierName = domain.LeagueTiers[m.Tier]
			}
		}
	}
	return leagues, nil
}
