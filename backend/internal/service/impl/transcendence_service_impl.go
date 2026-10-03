package impl

import (
	"context"
	"net/http"
	"strings"
	"time"

	"github.com/SafraouOussema/quarn-backend/internal/common/apperror"
	"github.com/SafraouOussema/quarn-backend/internal/common/logger"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/SafraouOussema/quarn-backend/internal/pkg/tafsir"
	"github.com/SafraouOussema/quarn-backend/internal/service"
	"github.com/google/uuid"
)

type tafsirFetcher interface {
	Fetch(ctx context.Context, surah, ayah int, lang string) (tafsir.Result, error)
}

type transcendenceService struct {
	repo   domain.TranscendenceRepository
	tafsir tafsirFetcher
}

func NewTranscendenceService(repo domain.TranscendenceRepository, t tafsirFetcher) service.TranscendenceService {
	return &transcendenceService{repo: repo, tafsir: t}
}

func (u *transcendenceService) AddHabit(ctx context.Context, userID uuid.UUID, habit *domain.Habit) error {
	habit.Title = strings.TrimSpace(habit.Title)
	if habit.Title == "" || len(habit.Title) > 120 {
		return apperror.Validation("habit title must be 1 to 120 characters")
	}
	if habit.GoalValue < 1 || habit.GoalValue > 100000 {
		return apperror.Validation("goal must be a positive number")
	}
	habit.UserID = userID
	return u.repo.CreateHabit(ctx, habit)
}

func (u *transcendenceService) GetHabits(ctx context.Context, userID uuid.UUID) ([]domain.Habit, error) {
	return u.repo.GetUserHabits(ctx, userID.String())
}

func (u *transcendenceService) TrackHabit(ctx context.Context, userID uuid.UUID, habitID uint, value int) error {
	if value < 1 || value > 10000 {
		return apperror.Validation("value must be between 1 and 10000")
	}
	log := &domain.HabitLog{
		HabitID: habitID,
		UserID:  userID,
		Value:   value,
		Date:    time.Now(),
	}
	return u.repo.LogHabit(ctx, log)
}

// GetTafsirInsight returns established commentary (tafsir) for one ayah, from
// Quran.com. It replaces a placeholder that returned the same invented
// "AI reflection" for every verse.
func (u *transcendenceService) GetTafsirInsight(ctx context.Context, userID uuid.UUID, surah, ayah int, lang string) (*domain.TafsirInsight, error) {
	if surah < 1 || surah > domain.TotalSurahs || ayah < 1 {
		return nil, apperror.BadRequest("invalid ayah reference")
	}
	res, err := u.tafsir.Fetch(ctx, surah, ayah, lang)
	if err != nil {
		logger.Warn().Err(err).Int("surah", surah).Int("ayah", ayah).Msg("tafsir fetch failed")
		return nil, apperror.New(http.StatusBadGateway, "TAFSIR_UNAVAILABLE", "tafsir is temporarily unavailable")
	}

	insight := &domain.TafsirInsight{
		SurahNumber: surah,
		AyahNumber:  ayah,
		UserID:      userID,
		Prompt:      "tafsir",
		Insight:     res.Text,
		Source:      res.Source,
		Lang:        res.Lang,
	}
	// Keep a reading history (signed-in users only); failing to save it must
	// not hide the commentary.
	if userID != uuid.Nil {
		if err := u.repo.SaveTafsirInsight(ctx, insight); err != nil {
			logger.Warn().Err(err).Msg("save tafsir history failed")
		}
	}
	return insight, nil
}

var validPulseTypes = map[string]bool{"dhikr": true, "quran": true, "prayer": true}

// TriggerPulse counts one act of worship. The value is always 1: accepting a
// client-supplied value let anyone inflate the global counters.
func (u *transcendenceService) TriggerPulse(ctx context.Context, eventType string, _ int, country string) error {
	if !validPulseTypes[eventType] {
		return apperror.Validation("unknown pulse type")
	}
	if len(country) > 60 {
		country = country[:60]
	}
	return u.repo.CreatePulseEvent(ctx, &domain.PulseEvent{Type: eventType, Value: 1, Country: country})
}

func (u *transcendenceService) GetPulseStats(ctx context.Context) (map[string]int, error) {
	return u.repo.GetGlobalPulse(ctx)
}
