package impl

import (
	"context"
	"encoding/json"
	"fmt"
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/common/logger"

	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/service"
)

// pulseSink receives anonymous "act of worship" counts for the Ummah Pulse.
type pulseSink interface {
	TriggerPulse(ctx context.Context, eventType string, value int, country string) error
}

// xpAwarder turns activity into XP, daily goal, streak and quest progress.
type xpAwarder interface {
	AwardForEvent(userID, eventType, entityType string, metadata map[string]interface{}) error
}

type analyticsService struct {
	repo     domain.AnalyticsRepository
	circleUC service.CircleService
	goalUC   service.GoalService
	pulse    pulseSink // optional
	xp       xpAwarder // optional
}

func NewAnalyticsService(repo domain.AnalyticsRepository, circleUC service.CircleService, goalUC service.GoalService, pulse pulseSink, xp xpAwarder) service.AnalyticsService {
	return &analyticsService{repo: repo, circleUC: circleUC, goalUC: goalUC, pulse: pulse, xp: xp}
}

// Which user events count towards the global Ummah Pulse.
var pulseTypeForEvent = map[string]string{
	"complete_azkar": "dhikr",
	"view_content":   "quran",
}

// RecordEvent is the single entry point for "a user did something": it logs
// the activity, then runs the consequences (badges, goals, circle goals,
// Ummah Pulse). Consequences are best effort: they are logged, not returned,
// so a failing badge check never loses the user's activity.
func (u *analyticsService) RecordEvent(userID, eventType, entityType, entityID string, metadata map[string]interface{}) error {
	at := domain.OccurredAt(metadata, time.Now())
	stored := make(map[string]interface{}, len(metadata))
	for k, v := range metadata {
		if k != domain.MetaOccurredAt { // kept as the log's date, not in its metadata
			stored[k] = v
		}
	}
	metaJSON, err := json.Marshal(stored)
	if err != nil {
		metaJSON = []byte("{}")
	}
	if err := u.repo.LogActivity(&domain.UserActivity{
		UserID: userID, EventType: eventType, EntityType: entityType, EntityID: entityID, Metadata: metaJSON, CreatedAt: at,
	}); err != nil {
		return err
	}

	warn := func(err error, what string) {
		if err != nil {
			logger.Warn().Err(err).Str("event", eventType).Msg(what)
		}
	}

	if u.xp != nil {
		warn(u.xp.AwardForEvent(userID, eventType, entityType, metadata), "xp award failed")
	}

	newBadges, err := u.repo.AwardNewBadges(userID)
	warn(err, "award badges failed")
	for _, badgeID := range newBadges {
		warn(u.circleUC.NudgeMilestone(userID, badgeID), "badge nudge failed")
	}

	// Goals this event moved, celebrated once: when it takes them across their
	// target (an event can add several verses at once).
	amount := domain.EventAmount(metadata)
	goals, err := u.goalUC.GetUserGoals(userID)
	warn(err, "load goals failed")
	for _, g := range goals {
		if domain.GoalEventTypes[g.GoalType] != eventType {
			continue
		}
		if domain.JustReached(g.CurrentValue, g.TargetValue, amount) {
			warn(u.circleUC.NudgeMilestone(userID, "GOAL_MET_"+g.GoalType), "goal nudge failed")
			warn(u.goalUC.UpdateStreak(userID, g.GoalType), "goal streak failed")
		}
	}

	warn(u.circleUC.CheckSharedGoalCompletion(userID, eventType, amount), "circle goals failed")

	if kind, ok := pulseTypeForEvent[eventType]; ok && u.pulse != nil {
		warn(u.pulse.TriggerPulse(context.Background(), kind, 1, ""), "pulse failed")
	}
	return nil
}

func (u *analyticsService) RecordClientEvent(userID, eventType, entityType, entityID string, metadata map[string]interface{}) error {
	if !domain.ClientEventTypes[eventType] {
		return apperror.Validation("unknown event type")
	}
	if len(entityType) > domain.MaxClientEntityLen || len(entityID) > domain.MaxClientEntityLen {
		return apperror.Validation("entity is too long")
	}
	if b, err := json.Marshal(metadata); err != nil || len(b) > domain.MaxClientMetadataLen {
		return apperror.Validation("metadata is too large")
	}
	if eventType == "read_ayahs" {
		if c, ok := metadata["count"].(float64); !ok || c < 1 || c > domain.MaxEventCount || c != float64(int(c)) {
			return apperror.Validation(fmt.Sprintf("read_ayahs needs a count between 1 and %d", domain.MaxEventCount))
		}
	}
	return u.RecordEvent(userID, eventType, entityType, entityID, metadata)
}

func (u *analyticsService) GetDashboardData() (*domain.AnalyticsStats, error) {
	return u.repo.GetGlobalStats()
}

func (u *analyticsService) GetUserJourney(userID string) (*domain.SpiritualJourney, error) {
	return u.repo.GetUserJourney(userID)
}

func (u *analyticsService) GetPublicJourney(userID string) (*domain.SpiritualJourney, error) {
	public, err := u.repo.IsJourneyPublic(userID)
	if err != nil {
		return nil, err
	}
	if !public {
		return nil, apperror.Forbidden("this journey is private")
	}
	return u.repo.GetUserJourney(userID)
}

func (u *analyticsService) UpdatePrivacy(userID string, public bool) error {
	return u.repo.UpdatePrivacy(userID, public)
}

func (u *analyticsService) GetMonthlyRecap(userID, month string) (*domain.MonthlyRecap, error) {
	if _, err := time.Parse("2006-01", month); err != nil {
		return nil, apperror.BadRequest("month must be YYYY-MM")
	}
	return u.repo.GetMonthlyRecap(userID, month)
}

func (u *analyticsService) GetAudioStats(userID string) (*domain.AudioStats, error) {
	return u.repo.GetAudioStats(userID)
}
