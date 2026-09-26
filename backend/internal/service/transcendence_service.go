package service

import (
	"context"
	"github.com/SafraouOussema/quarn-backend/internal/domain"
	"github.com/google/uuid"
)

type TranscendenceService interface {
	// Habits
	AddHabit(ctx context.Context, userID uuid.UUID, habit *domain.Habit) error
	GetHabits(ctx context.Context, userID uuid.UUID) ([]domain.Habit, error)
	TrackHabit(ctx context.Context, userID uuid.UUID, habitID uint, value int) error

	// Tafsir
	GetTafsirInsight(ctx context.Context, userID uuid.UUID, surah, ayah int, lang string) (*domain.TafsirInsight, error)

	// Tajweed

	// Pulse
	TriggerPulse(ctx context.Context, eventType string, value int, country string) error
	GetPulseStats(ctx context.Context) (map[string]int, error)
}
