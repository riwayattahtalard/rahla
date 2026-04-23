package usecase

import (
	"context"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/username/quarn-backend/internal/domain"
)

type transcendenceUseCase struct {
	repo domain.TranscendenceRepository
}

func NewTranscendenceUseCase(repo domain.TranscendenceRepository) domain.TranscendenceUseCase {
	return &transcendenceUseCase{repo: repo}
}

func (u *transcendenceUseCase) AddHabit(ctx context.Context, userID uuid.UUID, habit *domain.Habit) error {
	habit.UserID = userID
	return u.repo.CreateHabit(ctx, habit)
}

func (u *transcendenceUseCase) GetHabits(ctx context.Context, userID uuid.UUID) ([]domain.Habit, error) {
	return u.repo.GetUserHabits(ctx, userID.String())
}

func (u *transcendenceUseCase) TrackHabit(ctx context.Context, userID uuid.UUID, habitID uint, value int) error {
	log := &domain.HabitLog{
		HabitID: habitID,
		UserID:  userID,
		Value:   value,
		Date:    time.Now(),
	}
	return u.repo.LogHabit(ctx, log)
}

func (u *transcendenceUseCase) GetTafsirInsight(ctx context.Context, userID uuid.UUID, surah, ayah int) (*domain.TafsirInsight, error) {
	// Placeholder for AI Integration (Gemini/OpenAI)
	// In a real implementation, we would call an AI API here.
	insightText := fmt.Sprintf("AI Spiritual Reflection for Surah %d, Ayah %d: This verse emphasizes spiritual steadfastness and the importance of mindful devotion.", surah, ayah)
	
	insight := &domain.TafsirInsight{
		SurahNumber: surah,
		AyahNumber:  ayah,
		UserID:      userID,
		Prompt:      "Explain the spiritual significance of this verse.",
		Insight:     insightText,
		Source:      "Quarn AI (Gemini)",
	}

	err := u.repo.SaveTafsirInsight(ctx, insight)
	return insight, err
}

func (u *transcendenceUseCase) AnalyzeTajweed(ctx context.Context, userID uuid.UUID, surah, ayah int, audioPath string) (*domain.TajweedAnalysis, error) {
	// Placeholder for Audio Analysis logic
	analysis := &domain.TajweedAnalysis{
		UserID:    userID,
		SurahNum:  surah,
		AyahNum:   ayah,
		Score:     85.5,
		Feedback:  "Excellent pronunciation. Focus slightly more on the Madd length in the second word.",
		AudioURL:  audioPath,
		CreatedAt: time.Now(),
	}
	err := u.repo.SaveTajweedAnalysis(ctx, analysis)
	return analysis, err
}

func (u *transcendenceUseCase) TriggerPulse(ctx context.Context, eventType string, value int, country string) error {
	event := &domain.PulseEvent{
		Type:    eventType,
		Value:   value,
		Country: country,
	}
	return u.repo.CreatePulseEvent(ctx, event)
}

func (u *transcendenceUseCase) GetPulseStats(ctx context.Context) (map[string]int, error) {
	return u.repo.GetGlobalPulse(ctx)
}
